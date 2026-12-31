// Celulares conectados (ADR-0011, RF-13, RF-16, CA-17.4, CA-17.5). Registro pelo celular, lista,
// renomear e revogar. O device_token aparece só na resposta do registro; no banco fica o SHA-256.
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { nowIso, tx } from '../db.js';
import { assertValid, notFound, AppError } from './errors.js';
import { autoName, cleanName, validateName, DEVICE_PLATFORMS } from '../../shared/domain/device-name.js';
import { isStale, staleTitle } from '../../shared/domain/device-staleness.js';

const sha256 = (value) => createHash('sha256').update(String(value)).digest('hex');

// Papel em texto para a lista de aparelhos (mesmos nomes da tela de usuários).
const PAPEL = { personal: 'Personal', nutritionist: 'Nutricionista', superuser: 'Administrador' };

// Forma da API (contrato Device). revoked_at fica sempre null: a lista só traz celulares ativos.
// professional: quem usou o celular por último (nome e papel). Nulo = sem vínculo. Nunca senha, token ou CPF.
const toDevice = (row, now) => ({
  id: row.id,
  name: row.name,
  created_at: row.created_at,
  last_seen_at: row.last_seen_at ?? null,
  last_sync_at: row.last_sync_at ?? null,
  stale: isStale(row.last_sync_at ?? row.created_at, now),
  revoked_at: null,
  professional: row.prof_name ? { name: row.prof_name, role: PAPEL[row.prof_role_code] ?? '' } : null,
});

const activeNames = (db, exceptId = null) => db
  .prepare('SELECT name FROM devices WHERE revoked_at IS NULL AND id IS NOT ?')
  .all(exceptId)
  .map((row) => row.name);

// Celular ativo com esse id, ou 404 (revogado ou inexistente).
function findActive(db, deviceId) {
  const row = db.prepare('SELECT * FROM devices WHERE id = ? AND revoked_at IS NULL').get(String(deviceId));
  if (!row) throw notFound('Celular');
  return row;
}

/** Celulares ativos, do mais antigo para o mais novo. */
export function listDevices(db, now = new Date()) {
  return db.prepare(`SELECT d.*, u.name AS prof_name, u.role_code AS prof_role_code
    FROM devices d LEFT JOIN users u ON u.id = d.user_id
    WHERE d.revoked_at IS NULL ORDER BY d.created_at, d.name`)
    .all()
    .map((row) => toDevice(row, now));
}

/**
 * Registra o celular. O servidor escolhe o nome ("Android" ou "iPhone", com " 2"... se repetir).
 * userId: quem registrou (a rota POST /devices exige sessão), e já fica como profissional do celular.
 * @returns {{ device_id: string, device_token: string, name: string }} com status 201 na rota
 */
export function registerDevice(db, body = {}, userId = null) {
  if (!DEVICE_PLATFORMS.includes(body?.platform)) {
    assertValid({ platform: 'Informe o tipo do celular: android ou iphone.' });
  }
  const name = autoName(body.platform, activeNames(db));
  const id = randomUUID();
  const token = randomBytes(32).toString('base64url');
  try {
    db.prepare('INSERT INTO devices (id, name, token_hash, created_at, user_id) VALUES (?, ?, ?, ?, ?)')
      .run(id, name, sha256(token), nowIso(), userId ?? null);
  } catch (err) {
    // Dois registros ao mesmo tempo com o mesmo nome: a rede de segurança do índice responde.
    if (String(err?.message).includes('UNIQUE')) throw new AppError(409, 'Não deu para registrar o celular agora. Tente de novo.');
    throw err;
  }
  return { device_id: id, device_token: token, name };
}

/** Renomeia um celular ativo. O nome novo vale na hora na lista e nos avisos. */
// Na mesma transação, o título do aviso de 3 dias aberto desse celular também muda (ADR-0011 §2).
export function renameDevice(db, deviceId, body = {}, now = new Date()) {
  return tx(db, () => {
    const row = findActive(db, deviceId);
    assertValid(validateName(body?.name, activeNames(db, row.id)));
    const name = cleanName(body.name);
    db.prepare('UPDATE devices SET name = ? WHERE id = ?').run(name, row.id);
    db.prepare(`UPDATE notifications SET title = ?
      WHERE kind = 'device_stale' AND ref_type = 'device' AND ref_id = ? AND resolved_at IS NULL AND dismissed_at IS NULL`)
      .run(staleTitle(name), row.id);
    // O nome do profissional vem da mesma consulta da lista (o registro de findActive não traz).
    const vinculo = db.prepare(`SELECT u.name AS prof_name, u.role_code AS prof_role_code
      FROM devices d LEFT JOIN users u ON u.id = d.user_id WHERE d.id = ?`).get(row.id);
    return toDevice({ ...row, name, ...vinculo }, now);
  });
}

/** Revoga o celular: o token deixa de valer e o aviso de 3 dias dele (se houver) se resolve. */
export function revokeDevice(db, deviceId) {
  return tx(db, () => {
    const row = findActive(db, deviceId);
    const at = nowIso();
    db.prepare('UPDATE devices SET revoked_at = ? WHERE id = ?').run(at, row.id);
    db.prepare(`UPDATE notifications SET resolved_at = ?
      WHERE kind = 'device_stale' AND ref_type = 'device' AND ref_id = ? AND resolved_at IS NULL`)
      .run(at, row.id);
    return { ok: true };
  });
}

/**
 * M1: desativar ou excluir o profissional revoga os celulares dele (o token deixa de valer).
 * Usa revokeDevice, para o aviso de 3 dias também se resolver. Chamar ANTES de apagar o usuário,
 * senão o ON DELETE SET NULL solta o celular e ele volta a valer sem dono.
 */
export function revokeDevicesOfUser(db, userId) {
  const rows = db.prepare('SELECT id FROM devices WHERE user_id = ? AND revoked_at IS NULL').all(userId);
  return tx(db, () => {
    for (const row of rows) revokeDevice(db, row.id);
    return { revoked: rows.length };
  });
}

/**
 * Vínculo aparelho-profissional (24/12/2026): o celular passa a ser do usuário que acabou de entrar nele.
 * Quem chega por último vence. Só mexe em celular ativo; token desconhecido ou revogado não faz nada.
 * Chamado no login que traz o device_token do celular (POST /auth/login) e no registro (POST /devices).
 * @returns {boolean} true se o celular ativo foi vinculado
 */
export function vincularAparelhoPeloToken(db, deviceToken, userId) {
  if (typeof deviceToken !== 'string' || deviceToken.length === 0 || deviceToken.length > 200) return false;
  const { changes } = db.prepare('UPDATE devices SET user_id = ? WHERE token_hash = ? AND revoked_at IS NULL')
    .run(userId, sha256(deviceToken));
  return changes > 0;
}
