import { getSetting } from '../db.js';
import { getDay, pendingAttendance } from './appointments.js';
import { countUnreadNotifications } from './notifications.js';
import { countOpenConflicts } from './conflicts.js';
import { toISODate, addDays, minutesOfDay, parseTime } from '../../shared/domain/time.js';
import {
  DEFAULT_ANAMNESIS_VALIDITY_MONTHS,
  computeAnamnesisRenewal,
  normalizeAnamnesis,
} from '../../shared/domain/health.js';
import {
  DEFAULT_ASSESSMENT_INTERVAL_DAYS,
  computeAssessmentReminder,
  normalizeAssessmentReminder,
} from '../../shared/domain/evolution.js';

/** Números calculados a partir dos dados (nada fixo). */
export function dashboard(db, now = new Date()) {
  const today = toISODate(now);
  const nowMin = minutesOfDay(now);
  const day = getDay(db, today);
  const appts = day.slots.flatMap((s) => s.appointments);
  const upcoming = day.slots.filter((s) => parseTime(s.start_time) + s.duration_min > nowMin);
  const recent = db.prepare(`
    SELECT a.id, a.date, a.start_time, a.kind, a.attendance, st.name AS student_name,
           o.date AS origin_date, o.start_time AS origin_time,
           c.date AS rescheduled_date, c.start_time AS rescheduled_time
    FROM appointments a JOIN students st ON st.id = a.student_id
    LEFT JOIN appointments o ON o.id = a.origin_appointment_id
    LEFT JOIN appointments c ON c.origin_appointment_id = a.id
    WHERE a.date BETWEEN ? AND ? AND (a.attendance = 'falta' OR a.kind = 'remarcacao')
    ORDER BY a.date DESC, a.start_time DESC LIMIT 8`).all(addDays(today, -14), addDays(today, 14));

  const defaultMonths = Number(getSetting(db, 'anamnesis_validity_months') ?? DEFAULT_ANAMNESIS_VALIDITY_MONTHS);
  const defaultAssessmentDays = Number(getSetting(db, 'assessment_interval_days') ?? DEFAULT_ASSESSMENT_INTERVAL_DAYS);
  const activeStudents = db.prepare('SELECT id, name, extra FROM students WHERE active = 1 ORDER BY name COLLATE NOCASE').all();
  const lastAssessmentRows = db.prepare('SELECT student_id, MAX(date) AS last_date FROM assessments GROUP BY student_id').all();
  const lastAssessmentByStudent = new Map(lastAssessmentRows.map((r) => [r.student_id, r.last_date]));

  const anamnesis_renewals = [];
  const assessment_reminders = [];
  for (const st of activeStudents) {
    let extra;
    try { extra = JSON.parse(st.extra || '{}'); } catch { extra = {}; }

    const renewal = computeAnamnesisRenewal(normalizeAnamnesis(extra.anamnesis), { today, defaultMonths });
    if (renewal.status === 'expired' || renewal.status === 'due_soon') {
      anamnesis_renewals.push({
        student_id: st.id,
        student_name: st.name,
        mode: renewal.mode,
        status: renewal.status,
        due_date: renewal.due_date,
        days_remaining: renewal.days_remaining,
      });
    }

    const lastDate = lastAssessmentByStudent.get(st.id) ?? null;
    const assessment = computeAssessmentReminder(
      normalizeAssessmentReminder(extra.assessment_reminder),
      lastDate,
      { today, defaultDays: defaultAssessmentDays },
    );
    if (assessment.status === 'overdue' || assessment.status === 'due_soon') {
      assessment_reminders.push({
        student_id: st.id,
        student_name: st.name,
        mode: assessment.mode,
        status: assessment.status,
        due_date: assessment.due_date,
        days_remaining: assessment.days_remaining,
        last_date: assessment.last_date,
      });
    }
  }
  anamnesis_renewals.sort((a, b) => a.due_date.localeCompare(b.due_date) || a.student_name.localeCompare(b.student_name, 'pt-BR'));
  assessment_reminders.sort((a, b) => a.due_date.localeCompare(b.due_date) || a.student_name.localeCompare(b.student_name, 'pt-BR'));

  return {
    today,
    capacity: Number(getSetting(db, 'capacity')),
    demo: getSetting(db, 'demo_data') === '1',
    counts: {
      students: activeStudents.length,
      today_appointments: appts.length,
      today_slots: day.slots.length,
      today_present: appts.filter((a) => a.attendance === 'presente').length,
      // Treino realizado = todos os exercícios marcados (RN-12, calculado; execution é o registro antigo).
      today_done_blocks: appts.reduce((n, a) => n + a.blocks.filter((b) => b.progress?.complete).length, 0),
      today_planned_blocks: appts.reduce((n, a) => n + a.blocks.length, 0),
    },
    slots: day.slots.map((s) => ({
      start_time: s.start_time, end_time: s.end_time, occupancy: s.occupancy, capacity: s.capacity,
      students: s.appointments.map((a) => ({ id: a.id, name: a.student_name, kind: a.kind, attendance: a.attendance })),
      past: parseTime(s.start_time) + s.duration_min <= nowMin,
    })),
    next_slot: upcoming[0]?.start_time ?? null,
    pending: pendingAttendance(db, now).slice(0, 10),
    recent,
    anamnesis_renewals,
    assessment_reminders,
    // CA-17.2: quantos avisos abertos ainda não foram lidos (número do sino).
    notifications_unread: countUnreadNotifications(db),
    // RF-12, CA-12.3: conflitos aguardando conferência (aviso na Visão geral).
    conflicts_open: countOpenConflicts(db),
  };
}
