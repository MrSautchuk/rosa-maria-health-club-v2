// Celulares conectados (ADR-0011, RF-13, RF-16, CA-17.4, CA-17.5). Registro pelo celular, lista,
// renomear e revogar. O device_token aparece só na resposta do registro; no banco fica o SHA-256.
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { nowIso, tx } from '../db.js';
import { assertValid, notFound, AppError } from './errors.js';
import { autoName, cleanName, validateName, DEVICE_PLATFORMS } from '../../shared/domain/device-name.js';
import { isStale, staleTitle } from '../../shared/domain/device-staleness.js';

const sha256 = (value) => createHash('sha256').update(String(value)).digest('hex');

// Forma da API (contrato Device). revoked_at fica sempre null: a lista só traz celulares ativos.
const toDevice = (row, now) => ({
  id: row.id,
  name: row.name,
  created_at: row.created_at,
  last_seen_at: row.last_seen_at ?? null,
  last_sync_at: row.last_sync_at ?? null,
  stale: isStale(row.last_sync_at ?? row.created_at, now),
  revoked_at: null,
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
  return db.prepare('SELECT * FROM devices WHERE revoked_at IS NULL ORDER BY created_at, name')
    .all()
    .map((row) => toDevice(row, now));
}

/**
 * Registra o celular. O servidor escolhe o nome ("Android" ou "iPhone", com " 2"... se repetir).
 * @returns {{ device_id: string, device_token: string, name: string }} com status 201 na rota
 */
export function registerDevice(db, body = {}) {
  if (!DEVICE_PLATFORMS.includes(body?.platform)) {
    assertValid({ platform: 'Informe o tipo do celular: android ou iphone.' });
  }
  const name = autoName(body.platform, activeNames(db));
  const id = randomUUID();
  const token = randomBytes(32).toString('base64url');
  try {
    db.prepare('INSERT INTO devices (id, name, token_hash, created_at) VALUES (?, ?, ?, ?)')
      .run(id, name, sha256(token), nowIso());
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
    return toDevice({ ...row, name }, now);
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
