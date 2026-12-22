// Consultas da tabela sync_conflicts (modelo §4.8) e da tela de conferência. Sem regra de negócio aqui.
import { nowIso } from '../db.js';

// Linha com o nome do celular, o atendimento (vivo, para conferir a troca) e a remarcação, se houver.
const SELECT_CONFLICT = `
  SELECT c.*, d.name AS device_name,
         a.date AS appointment_date, a.start_time AS appointment_time, a.attendance AS live_attendance,
         st.name AS student_name,
         r.date AS rescheduled_date, r.start_time AS rescheduled_time
  FROM sync_conflicts c
  LEFT JOIN devices d ON d.id = c.device_id
  LEFT JOIN appointments a ON c.entity_type = 'appointment' AND a.id = CAST(c.entity_id AS INTEGER)
  LEFT JOIN students st ON st.id = a.student_id
  LEFT JOIN appointments r ON r.origin_appointment_id = a.id`;

export function insertConflict(db, row) {
  const info = db.prepare(`INSERT INTO sync_conflicts
    (op_uid, entity_type, entity_id, field, kind, rule, winner, server_value, server_changed_at, server_changed_by,
     device_value, device_changed_at, device_id, received_at, error_code)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    row.opUid, row.entityType, row.entityId, row.field, row.kind, row.rule, row.winner,
    row.serverValue, row.serverChangedAt, row.serverChangedBy,
    row.deviceValue, row.deviceChangedAt, row.deviceId, row.receivedAt ?? nowIso(), row.errorCode,
  );
  return Number(info.lastInsertRowid);
}

export function findConflict(db, id) {
  return db.prepare(`${SELECT_CONFLICT} WHERE c.id = ?`).get(id);
}

export function listConflicts(db, status) {
  const where = status === 'all' ? '' : 'WHERE c.status = ?';
  const args = status === 'all' ? [] : [status];
  return db.prepare(`${SELECT_CONFLICT} ${where} ORDER BY c.received_at, c.id`).all(...args);
}

export function countOpen(db) {
  return db.prepare(`SELECT COUNT(*) AS n FROM sync_conflicts WHERE status = 'open'`).get().n;
}

export function markResolved(db, id, resolution) {
  db.prepare(`UPDATE sync_conflicts SET status = 'resolved', resolution = ?, resolved_at = ? WHERE id = ?`)
    .run(resolution, nowIso(), id);
}
