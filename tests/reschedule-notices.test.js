// Aviso "remarcar?" (CA-18.1, CA-18.3): some quando a falta vira presença ou quando a remarcação existe.
import { describe, it, expect, beforeEach } from 'vitest';
import { openDb } from '../server/db.js';
import { createStudent } from '../server/services/students.js';
import { createSchedule } from '../server/services/schedules.js';
import { setAttendance, getDay, rescheduleAppointment } from '../server/services/appointments.js';
import { listNotifications } from '../server/services/notifications.js';
import { toISODate, addDays, weekdayOf } from '../shared/domain/time.js';

let db;
const today = toISODate();
const wd = weekdayOf(today);
const openAbsences = () => listNotifications(db, 'open').items.filter((n) => n.kind === 'absence');

beforeEach(() => {
  db = openDb(':memory:');
});

function apptOfAna() {
  const ana = createStudent(db, { name: 'Ana Souza' });
  createSchedule(db, { student_id: ana.id, weekday: wd, start_time: '07:30', duration_min: 60, block_ids: [] });
  getDay(db, today);
  return db.prepare('SELECT id FROM appointments WHERE student_id = ? AND date = ?').get(ana.id, today).id;
}

describe('aviso de falta some (CA-18.3)', () => {
  it('falta vira presença: o aviso é resolvido', () => {
    const id = apptOfAna();
    setAttendance(db, id, 'falta');
    expect(openAbsences()).toHaveLength(1);
    setAttendance(db, id, 'presente');
    expect(openAbsences()).toHaveLength(0);
  });

  it('remarcar a falta resolve o aviso e cria a remarcação', () => {
    const id = apptOfAna();
    setAttendance(db, id, 'falta');
    rescheduleAppointment(db, id, { date: addDays(today, 1), start_time: '09:00', duration_min: 60 });
    expect(openAbsences()).toHaveLength(0);
    const resolved = listNotifications(db, 'all').items.find((n) => n.kind === 'absence');
    expect(resolved.resolved_at).toBeTruthy();
  });
});
