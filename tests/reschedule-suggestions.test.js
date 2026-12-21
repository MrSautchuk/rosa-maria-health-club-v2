// Sugestões de remarcação de uma falta (RF-18, CA-18.1, CA-18.2, RN-09): regra pura e serviço com banco.
import { describe, it, expect, beforeEach } from 'vitest';
import { openDb } from '../server/db.js';
import { createStudent } from '../server/services/students.js';
import { createSchedule } from '../server/services/schedules.js';
import { setAttendance, getDay } from '../server/services/appointments.js';
import { getRescheduleSuggestions } from '../server/services/reschedule-suggestions.js';
import { listNotifications } from '../server/services/notifications.js';
import { buildRescheduleSuggestions, agendaDates, slotKey } from '../shared/domain/reschedule-suggestions.js';
import { toISODate, addDays, weekdayOf } from '../shared/domain/time.js';

const TODAY = '2026-12-14'; // segunda-feira: a janela vai de 14/12 a 20/12
const slot = (date, start_time, occupancy = 0, duration_min = 60) => ({ date, start_time, duration_min, occupancy });
const base = (over = {}) => ({
  appointmentId: 1,
  today: TODAY,
  capacity: 4,
  absence: { date: '2026-12-14', start_time: '07:30' },
  slots: [],
  studentBusy: new Set(),
  ...over,
});

describe('regra pura de sugestões (RN-09)', () => {
  it('a janela tem 7 dias a partir de hoje', () => {
    const dates = agendaDates(TODAY);
    expect(dates).toHaveLength(7);
    expect(dates[0]).toBe(TODAY);
    expect(dates[6]).toBe('2026-12-20');
  });

  it('primeiro o mesmo horário regular em outro dia, depois o horário mais próximo', () => {
    const r = buildRescheduleSuggestions(base({
      slots: [
        slot('2026-12-14', '07:30', 1),          // dia da falta: fora
        slot('2026-12-16', '07:30', 2),          // mesmo horário, outro dia: 1ª
        slot('2026-12-15', '07:30', 0),          // mesmo horário, outro dia: 2ª (dia mais cedo)
        slot('2026-12-17', '08:30', 0),          // mais próximo (1 h)
        slot('2026-12-18', '06:30', 0),          // também 1 h, dia depois
        slot('2026-12-19', '10:00', 0),          // mais longe
      ],
    }));
    expect(r.suggestions.map((s) => [s.date, s.start_time, s.reason])).toEqual([
      ['2026-12-15', '07:30', 'same_regular_time'],
      ['2026-12-16', '07:30', 'same_regular_time'],
      ['2026-12-17', '08:30', 'nearest_time'],
    ]);
    expect(r.suggestions[0]).toMatchObject({ duration_min: 60, occupancy: 0, capacity: 4 });
  });

  it('só sugere horário com vaga (ocupação abaixo da capacidade)', () => {
    const r = buildRescheduleSuggestions(base({
      slots: [slot('2026-12-15', '07:30', 4), slot('2026-12-15', '09:00', 3)],
    }));
    expect(r.suggestions.map((s) => s.start_time)).toEqual(['09:00']);
  });

  it('não sugere horário em que o próprio aluno já tem atendimento', () => {
    const r = buildRescheduleSuggestions(base({
      slots: [slot('2026-12-15', '07:30', 0), slot('2026-12-15', '09:00', 0)],
      studentBusy: new Set([slotKey('2026-12-15', '07:30')]),
    }));
    expect(r.suggestions.map((s) => s.start_time)).toEqual(['09:00']);
  });

  it('no máximo 3 sugestões, e horários fora dos 7 dias não entram', () => {
    const r = buildRescheduleSuggestions(base({
      slots: [
        slot('2026-12-15', '07:30'), slot('2026-12-16', '07:30'), slot('2026-12-17', '07:30'),
        slot('2026-12-18', '07:30'), slot('2026-12-21', '07:30'),
      ],
    }));
    expect(r.suggestions).toHaveLength(3);
    expect(r.suggestions.every((s) => s.date <= '2026-12-20')).toBe(true);
  });

  it('a agenda traz os 7 dias com lotado e livre, com fim do horário', () => {
    const r = buildRescheduleSuggestions(base({
      slots: [slot('2026-12-16', '09:00', 4, 50), slot('2026-12-16', '07:30', 2)],
    }));
    expect(r.days).toHaveLength(7);
    expect(r.days[2].date).toBe('2026-12-16');
    expect(r.days[2].slots).toEqual([
      { start_time: '07:30', end_time: '08:30', occupancy: 2, capacity: 4, status: 'free' },
      { start_time: '09:00', end_time: '09:50', occupancy: 4, capacity: 4, status: 'full' },
    ]);
    expect(r.appointment_id).toBe(1);
  });

  it('sem horário disponível, a lista vem vazia (sem erro)', () => {
    const r = buildRescheduleSuggestions(base({ slots: [slot('2026-12-15', '07:30', 4)] }));
    expect(r.suggestions).toEqual([]);
  });
});

describe('serviço de sugestões (banco em memória)', () => {
  let db;
  const today = toISODate();
  const wd = weekdayOf(today);

  beforeEach(() => {
    db = openDb(':memory:');
  });

  const apptOf = (studentId, date = today) => {
    getDay(db, date); // gera os atendimentos do dia a partir da programação
    return db.prepare('SELECT id FROM appointments WHERE student_id = ? AND date = ?').get(studentId, date).id;
  };

  it('falta cria o aviso "remarcar?" na central e as sugestões saem com o horário regular em outro dia', () => {
    const ana = createStudent(db, { name: 'Ana Souza' });
    const bia = createStudent(db, { name: 'Bia Lima' });
    createSchedule(db, { student_id: ana.id, weekday: wd, start_time: '07:30', duration_min: 60, block_ids: [] });
    createSchedule(db, { student_id: bia.id, weekday: (wd + 1) % 7, start_time: '07:30', duration_min: 60, block_ids: [] });

    const id = apptOf(ana.id);
    setAttendance(db, id, 'falta');

    const central = listNotifications(db, 'open');
    expect(central.items).toHaveLength(1);
    expect(central.items[0]).toMatchObject({
      kind: 'absence', ref_id: String(id), title: 'Ana Souza faltou, remarcar?', requires_action: false,
    });

    const r = getRescheduleSuggestions(db, id, today);
    expect(r.suggestions[0]).toMatchObject({ date: addDays(today, 1), start_time: '07:30', reason: 'same_regular_time' });
    expect(r.days).toHaveLength(7);
  });

  it('presença não cria aviso e sugestão só vale com falta (409)', () => {
    const ana = createStudent(db, { name: 'Ana Souza' });
    createSchedule(db, { student_id: ana.id, weekday: wd, start_time: '07:30', duration_min: 60, block_ids: [] });
    const id = apptOf(ana.id);
    setAttendance(db, id, 'presente');
    expect(listNotifications(db, 'open').items).toHaveLength(0);
    let err = null;
    try { getRescheduleSuggestions(db, id, today); } catch (e) { err = e; }
    expect(err?.status).toBe(409);
  });
});
