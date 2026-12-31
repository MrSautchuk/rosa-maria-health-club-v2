import { getSetting, nowIso, tx } from '../db.js';
import { AppError, assertValid, notFound } from './errors.js';
import { validateStudent } from '../../shared/domain/validation.js';
import { toISODate } from '../../shared/domain/time.js';
import { listSchedules, endSchedule } from './schedules.js';
import {
  DEFAULT_ANAMNESIS_VALIDITY_MONTHS,
  computeAnamnesisRenewal,
  normalizeAnamnesis,
  parqPositiveCount,
  hasParqAlert,
} from '../../shared/domain/health.js';
import {
  DEFAULT_ASSESSMENT_INTERVAL_DAYS,
  computeAssessmentReminder,
  normalizeAssessmentReminder,
  validateAssessmentReminder,
} from '../../shared/domain/evolution.js';
import { listStudentRestrictions, activeRestrictionsByStudents, latestAnamnesisInvite } from './health.js';
import { markHistoryForStudent } from './marks-queries.js';
import { nextInternalCode } from '../student-codes.js';

// Data de nascimento: vazio ou nulo limpa o campo (NULL no banco). O código RM-XXXX nunca é editado aqui.
const clean = (data) => ({
  name: String(data.name ?? '').trim().replace(/\s+/g, ' '),
  phone: String(data.phone ?? '').trim(),
  notes: String(data.notes ?? '').trim(),
  birth_date: String(data.birth_date ?? '').trim() || null,
});

function hydrate(row) {
  if (!row) return row;
  let extra;
  try { extra = JSON.parse(row.extra || '{}'); } catch { extra = {}; }
  const anamnesis = normalizeAnamnesis(extra.anamnesis);
  const assessment_reminder = normalizeAssessmentReminder(extra.assessment_reminder);
  return {
    ...row,
    active: !!row.active,
    extra,
    anamnesis,
    assessment_reminder,
    parq_positive_count: parqPositiveCount(anamnesis),
    parq_alert: hasParqAlert(anamnesis),
  };
}

export function listStudents(db, { includeInactive = true } = {}) {
  const rows = db.prepare(`SELECT * FROM students ${includeInactive ? '' : 'WHERE active = 1'} ORDER BY name COLLATE NOCASE`).all();
  const schedules = listSchedules(db);
  const byStudent = activeRestrictionsByStudents(db, rows.map((r) => r.id));
  return rows.map((r) => ({
    ...hydrate(r),
    active_restrictions: byStudent.get(r.id) ?? [],
    schedules: schedules.filter((s) => s.student_id === r.id)
      .map(({ id, weekday, start_time, duration_min }) => ({ id, weekday, start_time, duration_min })),
  }));
}

export function getStudent(db, id) {
  const row = db.prepare('SELECT * FROM students WHERE id = ?').get(id);
  if (!row) throw notFound('Aluno');
  return hydrate(row);
}

// O código RM-XXXX é dado na mesma transação do INSERT, então nunca se repete (decisão D4, 31/12/2026).
export function createStudent(db, data) {
  const s = clean(data);
  assertValid(validateStudent(s));
  return tx(db, () => {
    const internalCode = nextInternalCode(db);
    const { lastInsertRowid } = db.prepare(`INSERT INTO students (internal_code, name, phone, notes, birth_date, extra)
      VALUES (?, ?, ?, ?, ?, ?)`)
      .run(internalCode, s.name, s.phone, s.notes, s.birth_date, JSON.stringify(data.extra ?? {}));
    return getStudent(db, Number(lastInsertRowid));
  });
}

export function updateStudent(db, id, data) {
  const current = getStudent(db, id);
  const s = clean({ ...current, ...data });
  assertValid(validateStudent(s));
  const active = data.active === undefined ? current.active : !!data.active;
  return tx(db, () => {
    db.prepare(`UPDATE students SET name = ?, phone = ?, notes = ?, birth_date = ?, active = ?, extra = ?, updated_at = ?
      WHERE id = ?`)
      .run(s.name, s.phone, s.notes, s.birth_date, active ? 1 : 0, JSON.stringify(data.extra ?? current.extra), nowIso(), id);
    // Inativar encerra a programação futura, mas mantém todo o histórico.
    if (current.active && !active) {
      for (const sch of listSchedules(db).filter((x) => x.student_id === id)) endSchedule(db, sch.id);
    }
    return getStudent(db, id);
  });
}

/** Tudo o que a ficha do aluno mostra: programação, frequência, execuções. */
export function studentOverview(db, id) {
  const student = getStudent(db, id);
  const today = toISODate();
  const schedules = listSchedules(db).filter((s) => s.student_id === id);
  const attendance = db.prepare(`
    SELECT a.id, a.date, a.start_time, a.duration_min, a.kind, a.attendance, a.attendance_at,
           a.origin_appointment_id,
           o.date AS origin_date, o.start_time AS origin_time,
           c.id AS rescheduled_id, c.date AS rescheduled_date, c.start_time AS rescheduled_time
    FROM appointments a
    LEFT JOIN appointments o ON o.id = a.origin_appointment_id
    LEFT JOIN appointments c ON c.origin_appointment_id = a.id
    WHERE a.student_id = ? AND (a.date <= ? OR a.kind = 'remarcacao' OR a.attendance <> 'pendente')
    ORDER BY a.date DESC, a.start_time DESC`).all(id, today);
  const executions = db.prepare(`
    SELECT e.id, e.appointment_id, e.block_id, e.done_at, e.reverted_at, e.snapshot, a.date, a.start_time
    FROM executions e JOIN appointments a ON a.id = e.appointment_id
    WHERE e.student_id = ? ORDER BY e.done_at DESC`).all(id)
    .map((e) => ({ ...e, snapshot: JSON.parse(e.snapshot) }));
  // Histórico por exercício (RF-19, RF-10): inclui as desfeitas, que continuam no registro (RN-E5).
  const exercise_marks = markHistoryForStudent(db, id);
  const restrictions = listStudentRestrictions(db, id);
  const anamnesis_invite = latestAnamnesisInvite(db, id);
  const defaultMonths = Number(getSetting(db, 'anamnesis_validity_months') ?? DEFAULT_ANAMNESIS_VALIDITY_MONTHS);
  const anamnesis_renewal = computeAnamnesisRenewal(student.anamnesis, { today, defaultMonths });
  const defaultDays = Number(getSetting(db, 'assessment_interval_days') ?? DEFAULT_ASSESSMENT_INTERVAL_DAYS);
  const lastRow = db.prepare('SELECT MAX(date) AS last_date FROM assessments WHERE student_id = ?').get(id);
  const assessment_status = computeAssessmentReminder(student.assessment_reminder, lastRow?.last_date ?? null, { today, defaultDays });
  return {
    student,
    schedules,
    attendance,
    executions,
    exercise_marks,
    restrictions,
    anamnesis_invite,
    anamnesis_renewal,
    assessment_reminder: student.assessment_reminder,
    assessment_status,
  };
}

export function saveAssessmentReminder(db, studentId, data) {
  const sid = Number(studentId);
  const row = db.prepare('SELECT id, extra FROM students WHERE id = ?').get(sid);
  if (!row) throw notFound('Aluno');
  assertValid(validateAssessmentReminder(data));
  const reminder = normalizeAssessmentReminder(data);
  let extra;
  try { extra = JSON.parse(row.extra || '{}'); } catch { extra = {}; }
  extra.assessment_reminder = reminder;
  db.prepare('UPDATE students SET extra = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(extra), nowIso(), sid);
  const defaultDays = Number(getSetting(db, 'assessment_interval_days') ?? DEFAULT_ASSESSMENT_INTERVAL_DAYS);
  const lastRow = db.prepare('SELECT MAX(date) AS last_date FROM assessments WHERE student_id = ?').get(sid);
  const assessment_status = computeAssessmentReminder(reminder, lastRow?.last_date ?? null, { today: toISODate(), defaultDays });
  return { assessment_reminder: reminder, assessment_status };
}

export function assertStudentActive(db, id) {
  const s = getStudent(db, id);
  if (!s.active) throw new AppError(409, 'Aluno inativo. Reative o cadastro para programar treinos.');
  return s;
}
