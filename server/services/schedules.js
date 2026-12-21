import { getSetting, tx } from '../db.js';
import { AppError, assertValid, notFound } from './errors.js';
import { validateScheduleEntry } from '../../shared/domain/validation.js';
import { capacityCheck, findStudentConflicts } from '../../shared/domain/schedule.js';
import { toISODate, WEEKDAYS } from '../../shared/domain/time.js';

/** Programações ativas, com aluno e blocos. */
export function listSchedules(db) {
  const rows = db.prepare(`
    SELECT s.*, st.name AS student_name FROM schedules s
    JOIN students st ON st.id = s.student_id
    WHERE s.ends_on IS NULL ORDER BY s.weekday, s.start_time, st.name`).all();
  const blocksStmt = db.prepare(`
    SELECT b.id, b.name FROM schedule_blocks sb JOIN blocks b ON b.id = sb.block_id
    WHERE sb.schedule_id = ? ORDER BY sb.position`);
  return rows.map((r) => ({ ...r, blocks: blocksStmt.all(r.id) }));
}

export function getSchedule(db, id) {
  const s = listSchedules(db).find((x) => x.id === id);
  if (!s) throw notFound('Programação');
  return s;
}

function clean(data) {
  return {
    student_id: Number(data.student_id),
    weekday: Number(data.weekday),
    start_time: String(data.start_time ?? '').trim(),
    duration_min: Number(data.duration_min),
    block_ids: [...new Set((data.block_ids ?? []).map(Number))],
  };
}

/**
 * Verifica conflitos do aluno e capacidade do horário. Sem `force`, lança 409
 * para a interface mostrar o aviso e pedir confirmação.
 */
function checkPlacement(db, entry, force) {
  const active = listSchedules(db);
  const conflicts = findStudentConflicts(active, entry);
  if (conflicts.length > 0) {
    const c = conflicts[0];
    throw new AppError(409, `Conflito: o aluno já treina ${WEEKDAYS[c.weekday].toLowerCase()} às ${c.start_time}, horário que se sobrepõe a este.`, { code: 'STUDENT_CONFLICT' });
  }
  const capacity = Number(getSetting(db, 'capacity'));
  const occupants = active.filter((s) => s.id !== entry.id && s.weekday === entry.weekday && s.start_time === entry.start_time);
  const check = capacityCheck(occupants.length, capacity);
  if (check.exceeds && !force) {
    throw new AppError(409, `Horário cheio. ${check.message}`, {
      code: 'CAPACITY', capacity, occupants: occupants.map((o) => o.student_name),
    });
  }
}

function writeBlocks(db, scheduleId, blockIds) {
  db.prepare('DELETE FROM schedule_blocks WHERE schedule_id = ?').run(scheduleId);
  const check = db.prepare('SELECT id FROM blocks WHERE id = ? AND active = 1');
  const ins = db.prepare('INSERT INTO schedule_blocks (schedule_id, block_id, position) VALUES (?, ?, ?)');
  blockIds.forEach((bid, i) => {
    if (!check.get(bid)) throw new AppError(422, 'Bloco inexistente ou arquivado.');
    ins.run(scheduleId, bid, i);
  });
}

/**
 * Remove atendimentos futuros ainda "intocados" (sem presença, execução ou
 * remarcação). Eles são regerados com a programação nova; o passado fica intacto.
 */
function dropPristineFuture(db, scheduleId) {
  db.prepare(`
    DELETE FROM appointments WHERE schedule_id = ? AND date >= ? AND attendance = 'pendente'
      AND NOT EXISTS (SELECT 1 FROM executions e WHERE e.appointment_id = appointments.id)
      AND NOT EXISTS (SELECT 1 FROM execution_items ei WHERE ei.appointment_id = appointments.id)
      AND NOT EXISTS (SELECT 1 FROM appointment_item_overrides o WHERE o.appointment_id = appointments.id)
      AND NOT EXISTS (SELECT 1 FROM exercise_marks m WHERE m.appointment_id = appointments.id)
      AND NOT EXISTS (SELECT 1 FROM appointments c WHERE c.origin_appointment_id = appointments.id)`)
    .run(scheduleId, toISODate());
}

export function createSchedule(db, data, { force = false, startsOn } = {}) {
  const entry = clean(data);
  assertValid(validateScheduleEntry(entry));
  const student = db.prepare('SELECT active FROM students WHERE id = ?').get(entry.student_id);
  if (!student) throw notFound('Aluno');
  if (!student.active) throw new AppError(409, 'Aluno inativo. Reative o cadastro para programar treinos.');
  checkPlacement(db, entry, force);
  const id = tx(db, () => {
    const { lastInsertRowid } = db.prepare(
      'INSERT INTO schedules (student_id, weekday, start_time, duration_min, starts_on) VALUES (?, ?, ?, ?, ?)')
      .run(entry.student_id, entry.weekday, entry.start_time, entry.duration_min, startsOn ?? toISODate());
    const sid = Number(lastInsertRowid);
    writeBlocks(db, sid, entry.block_ids);
    return sid;
  });
  return getSchedule(db, id);
}

export function updateSchedule(db, id, data, { force = false } = {}) {
  const current = getSchedule(db, id);
  const entry = { ...clean({ ...current, block_ids: current.blocks.map((b) => b.id), ...data }), id, student_id: current.student_id };
  assertValid(validateScheduleEntry(entry));
  checkPlacement(db, entry, force);
  tx(db, () => {
    db.prepare('UPDATE schedules SET weekday = ?, start_time = ?, duration_min = ? WHERE id = ?')
      .run(entry.weekday, entry.start_time, entry.duration_min, id);
    writeBlocks(db, id, entry.block_ids);
    dropPristineFuture(db, id);
  });
  return getSchedule(db, id);
}

/** Encerra a programação (exclusão lógica). */
export function endSchedule(db, id) {
  getSchedule(db, id);
  tx(db, () => {
    db.prepare('UPDATE schedules SET ends_on = ? WHERE id = ?').run(toISODate(), id);
    dropPristineFuture(db, id);
  });
  return { ok: true };
}
