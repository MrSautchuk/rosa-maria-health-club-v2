// Cópia para o celular (ADR-0002 §1 e §3, RNF-09, CA-11.1, CA-11.6, CA-11.7, CA-17.4).
// Janela: hoje − 30 até hoje + 14. Antes de montar, cria os atendimentos regulares da janela (ensureRange)
// para que tenham id estável. Só leva o que o celular precisa: nada de anamnese, restrição ou avaliação.
import { tx, getSetting, nowIso } from '../db.js';
import { toISODate, addDays } from '../../shared/domain/time.js';
import { ensureRange, plannedBlockIds, loadOverridesByBlock, applyOverrides } from './appointments.js';
import { blockItems } from './blocks.js';
import { resolveNotification } from './notifications.js';

export const WINDOW_BACK_DAYS = 30;
export const WINDOW_AHEAD_DAYS = 14;
export const SYNC_FORMAT = 1;

// Treino do atendimento como o celular mostra: blocos previstos, com o ajuste deste atendimento.
function plannedBlocks(db, appt) {
  return plannedBlockIds(db, appt).map((blockId) => {
    const block = db.prepare('SELECT id, name FROM blocks WHERE id = ?').get(blockId);
    const items = applyOverrides(blockItems(db, blockId), loadOverridesByBlock(db, appt.id, blockId));
    return {
      id: blockId,
      name: block?.name ?? '',
      items: items.map((item, position) => ({
        position,
        exercise_id: item.exercise_id,
        exercise_name: item.exercise_name,
        sets: item.sets,
        reps: item.reps,
        load: item.load ?? '',
        rest: item.rest ?? '',
        notes: item.notes ?? '',
      })),
    };
  });
}

// Marcações ativas (não desfeitas) deste atendimento: o celular mostra o que já foi feito.
function activeMarks(db, apptId) {
  return db.prepare(`SELECT uid, block_id, position, exercise_id, done_at FROM exercise_marks
    WHERE appointment_id = ? AND undone_at IS NULL ORDER BY done_at`).all(apptId);
}

function projectAppointment(db, row) {
  return {
    id: row.id,
    student_id: row.student_id,
    student_name: row.student_name,
    start_time: row.start_time,
    duration_min: row.duration_min,
    kind: row.kind,
    attendance: row.attendance,
    version: row.version,
    blocks: plannedBlocks(db, row),
    marks: activeMarks(db, row.id),
  };
}

function groupByDate(items) {
  const days = new Map();
  for (const item of items) {
    if (!days.has(item.date)) days.set(item.date, []);
    days.get(item.date).push(item);
  }
  return [...days.entries()].map(([date, appointments]) => ({ date, appointments }));
}

/**
 * Monta a cópia do celular e, no fim, grava devices.last_sync_at e resolve o aviso device_stale do aparelho.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {{ id: string, name: string }} device aparelho autenticado pelo device token
 * @param {Date} [now]
 */
export function buildSnapshot(db, device, now = new Date()) {
  const today = toISODate(now);
  const from = addDays(today, -WINDOW_BACK_DAYS);
  const to = addDays(today, WINDOW_AHEAD_DAYS);
  return tx(db, () => {
    ensureRange(db, from, to);
    const rows = db.prepare(`
      SELECT a.*, st.name AS student_name FROM appointments a
      JOIN students st ON st.id = a.student_id
      WHERE a.date BETWEEN ? AND ? AND st.active = 1
      ORDER BY a.date, a.start_time, st.name COLLATE NOCASE`).all(from, to);
    const appointments = rows.map((row) => ({ date: row.date, ...projectAppointment(db, row) }));
    const students = db.prepare('SELECT id, name, internal_code, birth_date FROM students WHERE active = 1 ORDER BY name COLLATE NOCASE').all();
    const measurementTypes = db.prepare('SELECT id, name, unit FROM measurement_types WHERE active = 1 ORDER BY position, id').all();
    const at = nowIso();
    db.prepare('UPDATE devices SET last_sync_at = ?, last_seen_at = ? WHERE id = ?').run(at, at, device.id);
    resolveNotification(db, 'device_stale', 'device', device.id);
    return {
      server_time: at,
      access_code_version: 0,
      sync_format_min: SYNC_FORMAT,
      sync_format_max: SYNC_FORMAT,
      from,
      to,
      capacity: Number(getSetting(db, 'capacity')),
      students,
      measurement_types: measurementTypes,
      days: groupByDate(appointments),
    };
  });
}
