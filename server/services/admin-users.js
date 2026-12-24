// Gestão de usuários pelo painel do superuser (painel-administrativo.md, item 3). Toda ação entra na trilha.
// Regras: ninguém altera o próprio papel nem se desativa; o último superuser ativo fica protegido;
// quem tem histórico é desativado em vez de apagado (a trilha continua apontando para a conta).
import * as auth from './auth.js';
import { nowIso } from '../db.js';
import { AppError, assertValid, notFound } from './errors.js';
import { ROLE_CODES } from '../../shared/domain/permissions.js';
import { generateTemporaryPassword } from './temporary-password.js';
import { writeAudit } from './admin-logs.js';
import { revokeDevicesOfUser } from './devices.js';

const CONTACT_MAX = 120;
const LAST_SUPERUSER = 'Não é possível rebaixar, desativar ou excluir o último superusuário ativo.';
const SELF_CHANGE = 'Você não pode alterar o seu próprio papel nem desativar a sua própria conta.';
const SELF_DELETE = 'Você não pode excluir a sua própria conta.';
const ROLE_MESSAGE = 'Papel inválido: use personal, nutritionist ou superuser.';
const FIELD_LABELS = { name: 'nome', contact: 'contato', role_code: 'papel', active: 'ativo' };

const text = (value) => String(value ?? '').trim();
const isActive = (row) => row.active === 1;

// Estado para a tela: inativo tem prioridade; depois bloqueado (limitador de tentativas) e troca pendente.
function stateOf(row) {
  if (!isActive(row)) return 'inativo';
  if (auth.isLoginLocked(row.username)) return 'bloqueado';
  return row.must_change_password === 1 ? 'troca_pendente' : 'ativo';
}

// Só os campos que a tela pode ver (sem hash de senha, sem token).
function viewOf(row) {
  return {
    id: row.id,
    username: row.username,
    name: row.name,
    role_code: row.role_code,
    contact: row.contact,
    active: isActive(row),
    last_login_at: row.last_login_at ?? null,
    state: stateOf(row),
  };
}

function findUser(db, id) {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  if (!row) throw notFound('Usuário');
  return row;
}

function revokeSessions(db, userId, now = nowIso()) {
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now, userId);
}

// M1: desativar ou excluir também revoga os celulares do usuário (redefinir senha não revoga celular).
function revokeAccess(db, userId) {
  revokeSessions(db, userId);
  revokeDevicesOfUser(db, userId);
}

const countActiveSuperusers = (db) =>
  db.prepare("SELECT COUNT(*) AS n FROM users WHERE role_code = 'superuser' AND active = 1").get().n;

// Quem sai do papel superuser (rebaixado, desativado ou excluído) não pode ser o último ativo.
function assertNotLastSuperuser(db, row, staysSuperuser) {
  const losesRole = row.role_code === 'superuser' && isActive(row) && !staysSuperuser;
  if (losesRole && countActiveSuperusers(db) <= 1) throw new AppError(422, LAST_SUPERUSER);
}

// Quem tem histórico é desativado, não apagado. Conta: sessão, ação feita por ele, ou qualquer ação sobre ele
// (exceto a própria criação: um usuário recém-criado e sem uso pode ser apagado de verdade).
function hasHistory(db, id) {
  const row = db.prepare(`SELECT
      EXISTS (SELECT 1 FROM audit_log WHERE actor_user_id = ? OR (target_type = 'usuario' AND target_id = ? AND action != 'usuario_criado')) OR
      EXISTS (SELECT 1 FROM sessions WHERE user_id = ?) AS found`)
    .get(id, String(id), id);
  return row.found === 1;
}

/** Lista para a tela (o front recebe { items }). */
export function listUsers(db) {
  return db.prepare('SELECT * FROM users ORDER BY id').all().map(viewOf);
}

function assertContact(contact) {
  if (contact.length > CONTACT_MAX) assertValid({ contact: `Contato com no máximo ${CONTACT_MAX} caracteres.` });
}

/** Cria a conta com senha provisória. A senha aparece só na resposta desta chamada; no banco fica o hash. */
export function createUser(db, actor, input = {}) {
  const contact = text(input.contact);
  assertContact(contact);
  const username = text(input.username);
  const temporary = generateTemporaryPassword(username.toLowerCase());
  // Nome, usuário e papel são conferidos pelo auth.createUser (mesma regra do login).
  const created = auth.createUser(db, {
    username,
    password: temporary,
    name: text(input.name),
    roleCode: input.role_code ?? null,
    mustChangePassword: true,
  });
  db.prepare('UPDATE users SET contact = ? WHERE id = ?').run(contact, created.id);
  writeAudit(db, { actor, action: 'usuario_criado', target_type: 'usuario', target_id: created.id, detail: `papel: ${created.role_code}` });
  return { user: viewOf(findUser(db, created.id)), temporary_password: temporary };
}

// Campo ausente mantém o valor atual; campo presente é conferido.
function readPatch(input, before) {
  const errors = {};
  const patch = {
    name: input.name === undefined ? before.name : text(input.name),
    contact: input.contact === undefined ? before.contact : text(input.contact),
    role_code: input.role_code === undefined ? before.role_code : input.role_code,
    active: input.active === undefined ? isActive(before) : input.active,
  };
  if (!patch.name) errors.name = 'Informe o nome completo.';
  if (patch.contact.length > CONTACT_MAX) errors.contact = `Contato com no máximo ${CONTACT_MAX} caracteres.`;
  if (!ROLE_CODES.includes(patch.role_code)) errors.role_code = ROLE_MESSAGE;
  if (typeof patch.active !== 'boolean') errors.active = 'Use verdadeiro ou falso.';
  assertValid(errors);
  return patch;
}

// Nomes dos campos que mudaram, para a trilha (sem os valores: nome e contato são dado pessoal).
function changedFields(before, patch) {
  const current = { name: before.name, contact: before.contact, role_code: before.role_code, active: isActive(before) };
  return Object.keys(FIELD_LABELS).filter((key) => current[key] !== patch[key]).map((key) => FIELD_LABELS[key]);
}

/** Altera nome, contato, papel ou ativo. Desativar revoga as sessões. */
export function updateUser(db, actor, id, input = {}) {
  const before = findUser(db, id);
  const patch = readPatch(input, before);
  if (actor.id === id && (patch.role_code !== before.role_code || patch.active !== isActive(before))) {
    throw new AppError(422, SELF_CHANGE);
  }
  assertNotLastSuperuser(db, before, patch.role_code === 'superuser' && patch.active);
  db.prepare('UPDATE users SET name = ?, contact = ?, role_code = ?, active = ?, updated_at = ? WHERE id = ?')
    .run(patch.name, patch.contact, patch.role_code, patch.active ? 1 : 0, nowIso(), id);
  if (!patch.active) revokeAccess(db, id);
  const changes = changedFields(before, patch);
  if (changes.length > 0) {
    writeAudit(db, { actor, action: 'usuario_alterado', target_type: 'usuario', target_id: id, detail: `campos: ${changes.join(', ')}` });
  }
  return viewOf(findUser(db, id));
}

/** Gera nova senha provisória, obriga a troca e derruba as sessões. A senha aparece uma vez. */
export function resetPassword(db, actor, id) {
  const user = findUser(db, id);
  const temporary = generateTemporaryPassword(user.username);
  const now = nowIso();
  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 1, updated_at = ? WHERE id = ?')
    .run(auth.hashPassword(temporary), now, id);
  revokeSessions(db, id, now);
  writeAudit(db, { actor, action: 'senha_redefinida', target_type: 'usuario', target_id: id });
  return { user: viewOf(findUser(db, id)), temporary_password: temporary };
}

/** Limpa o limitador de tentativas do usuário (ele volta a poder entrar). */
export function unlockUser(db, actor, id) {
  const user = findUser(db, id);
  auth.unlockLogin(user.username);
  writeAudit(db, { actor, action: 'usuario_desbloqueado', target_type: 'usuario', target_id: id });
  return viewOf(findUser(db, id));
}

/** Apaga o usuário sem histórico; com histórico, só desativa. Nunca exclui a si mesmo nem o último superuser. */
export function deleteUser(db, actor, id) {
  const user = findUser(db, id);
  if (actor.id === id) throw new AppError(422, SELF_DELETE);
  assertNotLastSuperuser(db, user, false);
  if (hasHistory(db, id)) {
    db.prepare('UPDATE users SET active = 0, updated_at = ? WHERE id = ?').run(nowIso(), id);
    revokeAccess(db, id);
    writeAudit(db, { actor, action: 'usuario_desativado', target_type: 'usuario', target_id: id });
    return { deleted: false, deactivated: true };
  }
  revokeDevicesOfUser(db, id); // antes de apagar: o ON DELETE SET NULL soltaria o celular
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  // Dados de configuração da nutricionista (contato e registro) saem junto com a conta.
  db.prepare('DELETE FROM settings WHERE key = ?').run(`nutritionist_settings:${Number(id)}`);
  writeAudit(db, { actor, action: 'usuario_excluido', target_type: 'usuario', target_id: id });
  return { deleted: true, deactivated: false };
}
