// Trilha de auditoria e registro de erros do painel (painel-administrativo.md, itens 1 e 4).
// Regra: nenhum registro guarda senha, token, CPF ou dado de saúde. Quem chama passa só o código e o contexto.
import { nowIso } from '../db.js';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;
const RETENTION_DAYS = 180;
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_TEXT = 300;

// Corta texto livre para não virar depósito de dado (ex.: um usuário digitado por engano no login).
const cut = (value, max = MAX_TEXT) => String(value ?? '').slice(0, max);

/**
 * Grava uma ação na trilha. actor: { id, username, role_code, ip }; para falha de login, só o usuário digitado.
 * @returns {void}
 */
export function writeAudit(db, { actor = {}, action, target_type = '', target_id = '', detail = '', ip }) {
  db.prepare(`INSERT INTO audit_log (at, actor_user_id, actor_username, actor_role, action, target_type, target_id, detail, ip)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(nowIso(), actor.id ?? null, actor.username == null ? null : cut(actor.username, 64), actor.role_code ?? null,
      cut(action, 64), cut(target_type, 64), cut(target_id, 64), cut(detail), cut(ip ?? actor.ip, 64));
}

/**
 * Grava um erro no registro (o painel filtra por código, período e pessoa).
 * @returns {void}
 */
export function logError(db, { requestId = '', code, userId = null, username = '', roleCode = null, route = '', status, detail = '' }) {
  db.prepare(`INSERT INTO error_log (at, code, request_id, user_id, username, role_code, route, status, detail)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(nowIso(), cut(code, 32), cut(requestId, 16), userId, cut(username, 64), roleCode,
      cut(route, 200), Number(status), cut(detail));
}

// Limite da página: padrão 50, máximo 200 (valor inválido volta ao padrão).
function pageOf(input) {
  const limit = Number(input.limit);
  const offset = Number(input.offset);
  return {
    limit: Number.isInteger(limit) && limit > 0 ? Math.min(limit, MAX_LIMIT) : DEFAULT_LIMIT,
    offset: Number.isInteger(offset) && offset > 0 ? offset : 0,
  };
}

// Data só com dia (AAAA-MM-DD) vira o dia inteiro; data-hora ISO é usada como veio.
function periodBounds(input) {
  const from = input.from ? String(input.from) : '';
  const to = input.to ? String(input.to) : '';
  return {
    from: /^\d{4}-\d{2}-\d{2}$/.test(from) ? `${from}T00:00:00.000Z` : from,
    to: /^\d{4}-\d{2}-\d{2}$/.test(to) ? `${to}T23:59:59.999Z` : to,
  };
}

// Monta o filtro com valores parametrizados (nunca concatenados). table e colunas vêm do código.
function listLog(db, table, columns, input = {}) {
  const where = [];
  const params = [];
  for (const [field, column] of Object.entries(columns)) {
    if (input[field]) {
      where.push(`${column} = ?`);
      params.push(String(input[field]));
    }
  }
  const { from, to } = periodBounds(input);
  if (from) { where.push('at >= ?'); params.push(from); }
  if (to) { where.push('at <= ?'); params.push(to); }
  const { limit, offset } = pageOf(input);
  const clause = where.length ? ` WHERE ${where.join(' AND ')}` : '';
  const items = db.prepare(`SELECT * FROM ${table}${clause} ORDER BY at DESC, id DESC LIMIT ? OFFSET ?`)
    .all(...params, limit, offset);
  return { items, limit, offset };
}

const AUDIT_FILTERS = { action: 'action', user: 'actor_username' };
const ERROR_FILTERS = { code: 'code', user: 'username' };

/** Trilha, mais recentes primeiro. Filtros: action, user, from, to, limit, offset. */
export function listAudit(db, input = {}) {
  return listLog(db, 'audit_log', AUDIT_FILTERS, input);
}

/** Registro de erros, mais recentes primeiro. Filtros: code, user, from, to, limit, offset. */
export function listErrors(db, input = {}) {
  return listLog(db, 'error_log', ERROR_FILTERS, input);
}

/** Apaga trilha e erros mais velhos que 180 dias (decisão de 20/12/2026). Devolve quantos saíram. */
export function purgeOldLogs(db, now = new Date(), days = RETENTION_DAYS) {
  const cutoff = new Date(now.getTime() - days * DAY_MS).toISOString();
  const audit = db.prepare('DELETE FROM audit_log WHERE at < ?').run(cutoff).changes;
  const errors = db.prepare('DELETE FROM error_log WHERE at < ?').run(cutoff).changes;
  return { audit, errors };
}
