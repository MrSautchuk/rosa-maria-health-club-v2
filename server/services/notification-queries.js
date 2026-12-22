// Consultas SQL da central de avisos (tabela notifications, RF-17). Sem regra de negócio:
// quem decide o que pode ser feito é server/services/notifications.js.
import { nowIso } from '../db.js';

// Aviso aberto = não resolvido e não dispensado (CA-17.3: some quando o assunto é resolvido).
const OPEN = 'resolved_at IS NULL AND dismissed_at IS NULL';

/** Grava o aviso. Devolve o id, ou null se já existe um aberto igual (índice ux_notifications_open). */
export function insertNotification(db, row) {
  const result = db.prepare(`
    INSERT INTO notifications (kind, ref_type, ref_id, title, body, error_code, requires_action)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT DO NOTHING`).run(
    row.kind, row.refType, row.refId, row.title, row.body, row.errorCode, row.requiresAction,
  );
  return result.changes > 0 ? Number(result.lastInsertRowid) : null;
}

export function findById(db, id) {
  return db.prepare('SELECT * FROM notifications WHERE id = ?').get(id) ?? null;
}

/** Avisos mais recentes primeiro. openOnly = true deixa de fora os resolvidos e os dispensados. */
export function listRows(db, openOnly) {
  const where = openOnly ? `WHERE ${OPEN}` : '';
  return db.prepare(`SELECT * FROM notifications ${where} ORDER BY created_at DESC, id DESC`).all();
}

export function countOpen(db) {
  return db.prepare(`SELECT COUNT(*) AS n FROM notifications WHERE ${OPEN}`).get().n;
}

export function countUnread(db) {
  return db.prepare(`SELECT COUNT(*) AS n FROM notifications WHERE ${OPEN} AND read_at IS NULL`).get().n;
}

/** Marca como lido sem resolver o assunto (CA-17.2). Lido de novo não muda a data. */
export function markRead(db, id) {
  db.prepare('UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE id = ?').run(nowIso(), id);
}

/** Dispensa (só avisos sem requires_action; a regra fica no serviço). */
export function dismiss(db, id) {
  const now = nowIso();
  db.prepare('UPDATE notifications SET dismissed_at = ?, read_at = COALESCE(read_at, ?) WHERE id = ?').run(now, now, id);
}

/** Marca como resolvido todos os avisos abertos daquele assunto. Devolve quantos mudaram. */
export function resolveOpen(db, kind, refType, refId) {
  const result = db.prepare(`
    UPDATE notifications SET resolved_at = ?
    WHERE kind = ? AND ref_type = ? AND ref_id = ? AND ${OPEN}`).run(nowIso(), kind, refType, refId);
  return result.changes;
}

/** Outro aviso aberto do mesmo assunto (o índice ux_notifications_open não deixa dois). */
export function findOtherOpenSameSubject(db, row) {
  return db.prepare(`
    SELECT id FROM notifications
    WHERE kind = ? AND ref_type = ? AND ref_id = ? AND id <> ? AND ${OPEN}`).get(row.kind, row.ref_type, row.ref_id, row.id) ?? null;
}

/** Reabre o aviso dispensado. O lido só volta a zero se foi gravado pela mesma dispensa (mesmo instante). */
export function reopenDismissed(db, id, dismissedAt) {
  db.prepare(`
    UPDATE notifications
    SET dismissed_at = NULL, read_at = CASE WHEN read_at = ? THEN NULL ELSE read_at END
    WHERE id = ?`).run(dismissedAt, id);
}

/** Tira a marca de lido (desfazer "lido"). */
export function unmarkRead(db, id) {
  db.prepare('UPDATE notifications SET read_at = NULL WHERE id = ?').run(id);
}
