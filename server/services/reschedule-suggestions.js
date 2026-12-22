// Sugestões de remarcação de uma falta (RF-18, RN-09): junta os horários da janela de 7 dias
// e chama a regra pura de shared/domain/reschedule-suggestions.js.
import { getSetting } from '../db.js';
import { AppError } from './errors.js';
import { getAppointment, ensureRange } from './appointments.js';
import { canReschedule, countsTowardCapacity } from '../../shared/domain/attendance.js';
import { agendaDates, buildRescheduleSuggestions, slotKey } from '../../shared/domain/reschedule-suggestions.js';
import { toISODate } from '../../shared/domain/time.js';

/** Agrupa as linhas da janela em horários (data + início), com a ocupação que conta para a vaga. */
function slotsFromRows(rows) {
  const byKey = new Map();
  for (const r of rows) {
    const key = slotKey(r.date, r.start_time);
    if (!byKey.has(key)) {
      byKey.set(key, { date: r.date, start_time: r.start_time, duration_min: r.duration_min, occupancy: 0 });
    }
    if (countsTowardCapacity(r)) byKey.get(key).occupancy += 1;
  }
  return [...byKey.values()];
}

/**
 * Sugestões para um atendimento com falta (CA-18.2). Só vale com falta e sem remarcação ainda (409).
 * @param {string} [today] primeiro dia da agenda; por padrão, hoje.
 */
export function getRescheduleSuggestions(db, id, today = toISODate()) {
  const absence = getAppointment(db, id);
  const hasChild = !!db.prepare('SELECT 1 FROM appointments WHERE origin_appointment_id = ?').get(id);
  const can = canReschedule(absence, hasChild);
  if (!can.ok) throw new AppError(409, can.error);

  const dates = agendaDates(today);
  const last = dates[dates.length - 1];
  ensureRange(db, today, last);
  const rows = db.prepare(`
    SELECT student_id, date, start_time, duration_min, attendance
    FROM appointments WHERE date BETWEEN ? AND ?`).all(today, last);
  const studentBusy = new Set(
    rows.filter((r) => r.student_id === absence.student_id).map((r) => slotKey(r.date, r.start_time)),
  );

  return buildRescheduleSuggestions({
    appointmentId: absence.id,
    today,
    capacity: Number(getSetting(db, 'capacity')),
    absence: { date: absence.date, start_time: absence.start_time },
    slots: slotsFromRows(rows),
    studentBusy,
  });
}
