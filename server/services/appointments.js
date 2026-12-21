// Atendimentos concretos: geração a partir da programação, presença,
// remarcação e execução de blocos.
import { getSetting, nowIso, tx } from '../db.js';
import { AppError, notFound } from './errors.js';
import { blockItems } from './blocks.js';
import { activeRestrictionsByStudents } from './health.js';
import { groupIntoSlots, capacityCheck, endTime } from '../../shared/domain/schedule.js';
import {
  canChangeAttendance, canReschedule, buildReschedule, countsTowardCapacity, ATTENDANCE, summarizeAttendance,
} from '../../shared/domain/attendance.js';
import { makeExecutionSnapshot } from '../../shared/domain/blocks.js';
import { summarizeLoadProgression } from '../../shared/domain/evolution.js';
import { trainingProgress } from '../../shared/domain/training-progress.js';
import { activeMarksByAppointment, markedExerciseRows } from './marks-queries.js';
import { normalizeAnamnesis, hasParqAlert, findRestrictionConflicts } from '../../shared/domain/health.js';
import { validateRescheduleTarget } from '../../shared/domain/validation.js';
import { assertValid } from './errors.js';
import { notifyAbsence, resolveNotification } from './notifications.js';
import { toISODate, weekdayOf, addDays, isValidDate, parseTime, minutesOfDay } from '../../shared/domain/time.js';

/** Gera (sem duplicar) os atendimentos regulares de uma data a partir da programação. */
export function ensureDay(db, date) {
  db.prepare(`
    INSERT OR IGNORE INTO appointments (student_id, date, start_time, duration_min, schedule_id, kind)
    SELECT s.student_id, ?, s.start_time, s.duration_min, s.id, 'regular'
    FROM schedules s
    WHERE s.weekday = ? AND s.starts_on <= ? AND (s.ends_on IS NULL OR ? < s.ends_on)`)
    .run(date, weekdayOf(date), date, date);
}

export function ensureRange(db, from, to) {
  let d = from;
  let guard = 0;
  while (d <= to && guard++ < 400) { ensureDay(db, d); d = addDays(d, 1); }
}

const APPT_SELECT = `
  SELECT a.*, st.name AS student_name, st.extra AS student_extra,
         o.date AS origin_date, o.start_time AS origin_time,
         c.id AS rescheduled_id, c.date AS rescheduled_date, c.start_time AS rescheduled_time
  FROM appointments a
  JOIN students st ON st.id = a.student_id
  LEFT JOIN appointments o ON o.id = a.origin_appointment_id
  LEFT JOIN appointments c ON c.origin_appointment_id = a.id`;

export function getAppointment(db, id) {
  const a = db.prepare(`${APPT_SELECT} WHERE a.id = ?`).get(id);
  if (!a) throw notFound('Atendimento');
  return a;
}

/** Blocos previstos: os gravados na remarcação ou os da programação atual. */
export function plannedBlockIds(db, appt) {
  if (appt.block_ids) return JSON.parse(appt.block_ids);
  if (!appt.schedule_id) return [];
  return db.prepare('SELECT block_id FROM schedule_blocks WHERE schedule_id = ? ORDER BY position')
    .all(appt.schedule_id).map((r) => r.block_id);
}

function blockView(db, id, cache) {
  if (!cache.has(id)) {
    const b = db.prepare('SELECT id, name, notes FROM blocks WHERE id = ?').get(id);
    cache.set(id, b && { ...b, items: blockItems(db, id) });
  }
  return cache.get(id);
}

export function loadOverridesByBlock(db, appointmentId, blockId = null) {
  const baseQuery = `
    SELECT o.block_id, o.block_item_id, o.exercise_id, o.sets, o.reps, o.load, o.rest,
           e.name AS exercise_name, e.category, e.photo
    FROM appointment_item_overrides o
    JOIN exercises e ON e.id = o.exercise_id`;
  const rows = blockId == null
    ? db.prepare(`${baseQuery} WHERE o.appointment_id = ?`).all(appointmentId)
    : db.prepare(`${baseQuery} WHERE o.appointment_id = ? AND o.block_id = ?`).all(appointmentId, blockId);
  const byBlock = new Map();
  for (const row of rows) {
    let byItem = byBlock.get(row.block_id);
    if (!byItem) {
      byItem = new Map();
      byBlock.set(row.block_id, byItem);
    }
    byItem.set(row.block_item_id, row);
  }
  return blockId == null ? byBlock : (byBlock.get(blockId) ?? null);
}

export function applyOverrides(items, overrideMap) {
  return items.map((it) => {
    const ov = overrideMap?.get(it.id);
    const substituted = !!(ov && ov.exercise_id !== it.exercise_id);
    return {
      ...it,
      exercise_id: substituted ? ov.exercise_id : it.exercise_id,
      exercise_name: substituted ? ov.exercise_name : it.exercise_name,
      category: substituted ? ov.category : it.category,
      photo: substituted ? ov.photo : it.photo,
      sets: ov ? ov.sets : it.sets,
      reps: ov ? ov.reps : it.reps,
      load: ov ? ov.load : it.load,
      rest: ov ? ov.rest : it.rest,
      prescribed: {
        sets: it.sets,
        reps: it.reps,
        load: it.load,
        rest: it.rest,
      },
      prescribed_exercise: {
        exercise_id: it.exercise_id,
        exercise_name: it.exercise_name,
        category: it.category,
      },
      substituted,
      adjusted: !!ov,
    };
  });
}

function resolvePlannedBlockItem(db, appointmentId, blockId, itemId, attendanceMsg) {
  const appt = getAppointment(db, appointmentId);
  if (appt.attendance === ATTENDANCE.FALTA) {
    throw new AppError(409, attendanceMsg);
  }
  const bid = Number(blockId);
  const iid = Number(itemId);
  if (!Number.isInteger(bid) || !plannedBlockIds(db, appt).includes(bid)) {
    throw new AppError(422, 'Este bloco não está previsto para o atendimento.');
  }
  const items = blockItems(db, bid);
  const target = items.find((it) => it.id === iid);
  if (!target) {
    throw new AppError(422, 'Este exercício não pertence ao bloco.');
  }
  return { appt, bid, items, target };
}

export const PAIN_LEVELS = ['nenhuma', 'leve', 'moderada', 'forte'];

function loadFeedbackByAppointments(db, appointmentIds) {
  const byAppt = new Map();
  if (!appointmentIds.length) return byAppt;
  const placeholders = appointmentIds.map(() => '?').join(', ');
  const rows = db.prepare(`
    SELECT appointment_id, rpe, pain_level, pain_region, notes, updated_at
    FROM session_feedback
    WHERE appointment_id IN (${placeholders})
  `).all(...appointmentIds);
  for (const row of rows) {
    byAppt.set(row.appointment_id, {
      rpe: row.rpe,
      pain_level: row.pain_level,
      pain_region: row.pain_region,
      notes: row.notes,
      updated_at: row.updated_at,
    });
  }
  return byAppt;
}

function loadPreviousFeedback(db, appt) {
  const row = db.prepare(`
    SELECT a.date, sf.rpe, sf.pain_level, sf.pain_region, sf.notes
    FROM session_feedback sf
    JOIN appointments a ON a.id = sf.appointment_id
    WHERE sf.student_id = ? AND a.id != ?
      AND (a.date < ? OR (a.date = ? AND a.start_time < ?))
    ORDER BY a.date DESC, a.start_time DESC, a.id DESC
    LIMIT 1
  `).get(appt.student_id, appt.id, appt.date, appt.date, appt.start_time);
  return row ?? null;
}

/** Marcação ativa no formato ExerciseMark do contrato (openapi.yaml). */
function toExerciseMark(mark) {
  return { uid: mark.uid, done_at: mark.done_at, origin: mark.origin, snapshot: mark.snapshot };
}

/** Marcações por exercício de atendimentos anteriores (a "última execução" e a progressão as usam). */
function markRowsBefore(db, appt, exerciseIds) {
  const ids = new Set(exerciseIds);
  return markedExerciseRows(db, appt.student_id).filter((row) => ids.has(row.exercise_id)
    && row.appointment_id !== appt.id
    && (row.date < appt.date || (row.date === appt.date && row.start_time < appt.start_time)));
}

/** Ordena do mais recente para o mais antigo (data, horário, hora da marcação). */
function newestFirst(a, b) {
  return b.date.localeCompare(a.date)
    || b.start_time.localeCompare(a.start_time)
    || String(b.done_at).localeCompare(String(a.done_at));
}

function loadLastExecutionByExercise(db, appt, exerciseIds) {
  const uniqueIds = [...new Set(exerciseIds.filter((n) => Number.isInteger(n) && n > 0))];
  const byEx = new Map();
  if (!uniqueIds.length) return byEx;
  const placeholders = uniqueIds.map(() => '?').join(', ');
  const rows = db.prepare(`
    SELECT ei.exercise_id, a.date, a.start_time, ei.done_at,
           COALESCE(o.sets, bi.sets) AS sets,
           COALESCE(o.reps, bi.reps, '') AS reps,
           COALESCE(o.load, bi.load, '') AS load
    FROM execution_items ei
    JOIN appointments a ON a.id = ei.appointment_id
    LEFT JOIN appointment_item_overrides o
      ON o.appointment_id = ei.appointment_id AND o.block_id = ei.block_id AND o.block_item_id = ei.block_item_id
    LEFT JOIN block_items bi ON bi.id = ei.block_item_id
    WHERE a.student_id = ? AND a.id != ?
      AND (a.date < ? OR (a.date = ? AND a.start_time < ?))
      AND ei.exercise_id IN (${placeholders})
    ORDER BY a.date DESC, a.start_time DESC, ei.done_at DESC, ei.id DESC
  `).all(appt.student_id, appt.id, appt.date, appt.date, appt.start_time, ...uniqueIds);
  const newest = [...rows, ...markRowsBefore(db, appt, uniqueIds)].sort(newestFirst);
  for (const row of newest) {
    if (!byEx.has(row.exercise_id)) {
      byEx.set(row.exercise_id, {
        date: row.date,
        sets: row.sets,
        reps: row.reps,
        load: row.load,
      });
    }
  }
  return byEx;
}

function decorate(db, appt, cache, restrictionsByStudent, feedbackByAppt) {
  const executions = db.prepare('SELECT * FROM executions WHERE appointment_id = ? ORDER BY done_at')
    .all(appt.id).map((e) => ({ ...e, snapshot: JSON.parse(e.snapshot) }));
  const itemRows = db.prepare('SELECT block_id, block_item_id, done_at FROM execution_items WHERE appointment_id = ?')
    .all(appt.id);
  const doneByBlock = new Map();
  for (const row of itemRows) {
    let byItem = doneByBlock.get(row.block_id);
    if (!byItem) {
      byItem = new Map();
      doneByBlock.set(row.block_id, byItem);
    }
    byItem.set(row.block_item_id, row.done_at);
  }
  const overridesByBlock = loadOverridesByBlock(db, appt.id);
  const studentRestrictions = restrictionsByStudent?.get(appt.student_id) ?? [];
  let anamnesisRaw;
  try { anamnesisRaw = JSON.parse(appt.student_extra || '{}').anamnesis; } catch { anamnesisRaw = null; }
  const studentParqAlert = hasParqAlert(normalizeAnamnesis(anamnesisRaw));
  // Marcações por exercício (ADR-0008): a posição do exercício no treino é a chave.
  const marks = activeMarksByAppointment(db, [appt.id]).get(appt.id) ?? [];
  const marksByPosition = new Map(marks.map((m) => [`${m.block_id}:${m.position}`, m]));

  const rawBlocks = plannedBlockIds(db, appt).map((id) => blockView(db, id, cache)).filter(Boolean).map((b) => {
    const execution = executions.filter((e) => e.block_id === b.id && !e.reverted_at).at(-1) ?? null;
    const doneMap = doneByBlock.get(b.id);
    const items = applyOverrides(b.items, overridesByBlock.get(b.id)).map((it, position) => {
      const mark = marksByPosition.get(`${b.id}:${position}`) ?? null;
      const doneAt = doneMap?.get(it.id) ?? (execution ? execution.done_at : null) ?? mark?.done_at ?? null;
      return { ...it, done: !!doneAt, done_at: doneAt, mark: mark ? toExerciseMark(mark) : null };
    });
    return { ...b, items, execution };
  });

  const lastByEx = loadLastExecutionByExercise(
    db,
    appt,
    rawBlocks.flatMap((b) => b.items.map((it) => it.exercise_id)),
  );

  const blocks = rawBlocks.map((b) => {
    const items = b.items.map((it) => ({
      ...it,
      last_execution: lastByEx.get(it.exercise_id) ?? null,
    }));
    // RN-12: o treino é realizado quando todos os exercícios estão marcados (calculado, não gravado).
    const progress = trainingProgress(items.map((it) => it.done));
    return {
      ...b,
      items,
      progress,
      done_count: progress.done,
      total_count: progress.total,
      completed: progress.complete,
      conflicts: findRestrictionConflicts(studentRestrictions, items),
    };
  });
  const { block_ids: _block_ids, student_extra: _student_extra, ...rest } = appt;
  return {
    ...rest,
    end_time: endTime(appt.start_time, appt.duration_min),
    blocks,
    // executions: nome antigo, mantido para quem já lê; legacy_executions é o nome do contrato (só leitura).
    executions,
    legacy_executions: executions,
    student_restrictions: studentRestrictions,
    student_parq_alert: studentParqAlert,
    feedback: feedbackByAppt?.get(appt.id) ?? null,
    last_feedback: loadPreviousFeedback(db, appt),
  };
}

/** Agenda concreta de um dia, agrupada por horário, com capacidade. */
export function getDay(db, date) {
  if (!isValidDate(date)) throw new AppError(400, 'Data inválida.');
  ensureDay(db, date);
  const capacity = Number(getSetting(db, 'capacity'));
  const cache = new Map();
  const rawRows = db.prepare(`${APPT_SELECT} WHERE a.date = ? ORDER BY a.start_time, st.name COLLATE NOCASE`).all(date);
  const restrictionsByStudent = activeRestrictionsByStudents(db, rawRows.map((r) => r.student_id));
  const feedbackByAppt = loadFeedbackByAppointments(db, rawRows.map((r) => r.id));
  const rows = rawRows.map((a) => decorate(db, a, cache, restrictionsByStudent, feedbackByAppt));
  const slots = groupIntoSlots(rows).map((s) => ({
    start_time: s.start_time,
    duration_min: s.duration_min,
    end_time: endTime(s.start_time, s.duration_min),
    occupancy: s.items.filter(countsTowardCapacity).length,
    capacity,
    appointments: s.items,
  }));
  return { date, capacity, slots };
}

export function getAppointmentView(db, id) {
  const appt = getAppointment(db, id);
  const restrictionsByStudent = activeRestrictionsByStudents(db, [appt.student_id]);
  const feedbackByAppt = loadFeedbackByAppointments(db, [appt.id]);
  return decorate(db, appt, new Map(), restrictionsByStudent, feedbackByAppt);
}

const hasChild = (db, id) => !!db.prepare('SELECT 1 FROM appointments WHERE origin_appointment_id = ?').get(id);

export function setAttendance(db, id, status) {
  const appt = getAppointment(db, id);
  const check = canChangeAttendance(appt, status, hasChild(db, id));
  if (!check.ok) throw new AppError(409, check.error);
  // Versão e autor da presença (ADR-0002 §1): o envio do celular confere a versão antes de gravar.
  if (appt.attendance !== status) {
    db.prepare(`UPDATE appointments SET attendance = ?, attendance_at = ?, version = version + 1,
      attendance_changed_by = 'computer' WHERE id = ?`)
      .run(status, status === ATTENDANCE.PENDENTE ? null : nowIso(), id);
  }
  // CA-18.1 cria o aviso "remarcar?"; deixar de ser falta resolve o aviso (decisão do coordenador).
  if (status === ATTENDANCE.FALTA) {
    notifyAbsence(db, { appointmentId: id, studentName: appt.student_name, date: appt.date, startTime: appt.start_time });
  } else {
    resolveNotification(db, 'absence', 'appointment', id);
  }
  return getAppointmentView(db, id);
}

/**
 * Remarca uma falta: o atendimento original permanece (com a falta) e um novo
 * registro do tipo "remarcacao" é criado, apontando para o original.
 */
export function rescheduleAppointment(db, id, target, { force = false } = {}) {
  const t = {
    date: String(target.date ?? ''),
    start_time: String(target.start_time ?? '').trim(),
    duration_min: Number(target.duration_min),
  };
  assertValid(validateRescheduleTarget(t));
  const original = getAppointment(db, id);
  const can = canReschedule(original, hasChild(db, id));
  if (!can.ok) throw new AppError(409, can.error);
  if (t.date === original.date && t.start_time === original.start_time) {
    throw new AppError(422, 'Escolha um dia ou horário diferente do atendimento original.');
  }
  return tx(db, () => {
    ensureDay(db, t.date);
    const sameTime = db.prepare(`${APPT_SELECT} WHERE a.date = ? AND a.start_time = ?`).all(t.date, t.start_time);
    if (sameTime.some((a) => a.student_id === original.student_id)) {
      throw new AppError(409, 'O aluno já tem atendimento neste dia e horário.');
    }
    const occupants = sameTime.filter(countsTowardCapacity);
    const capacity = Number(getSetting(db, 'capacity'));
    const check = capacityCheck(occupants.length, capacity);
    if (check.exceeds && !force) {
      throw new AppError(409, `Horário de destino cheio. ${check.message}`, {
        code: 'CAPACITY', capacity, occupants: occupants.map((o) => o.student_name),
      });
    }
    const n = buildReschedule(original, plannedBlockIds(db, original), t);
    const { lastInsertRowid } = db.prepare(`
      INSERT INTO appointments (student_id, date, start_time, duration_min, schedule_id, kind, origin_appointment_id, attendance, block_ids)
      VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)`)
      .run(n.student_id, n.date, n.start_time, n.duration_min, n.kind, n.origin_appointment_id, n.attendance, JSON.stringify(n.block_ids));
    // CA-18.3: a remarcação existe, então o aviso "remarcar?" some.
    resolveNotification(db, 'absence', 'appointment', id);
    return getAppointmentView(db, Number(lastInsertRowid));
  });
}

/** Marca um bloco como realizado, gravando a fotografia da prescrição. */
export function markExecution(db, appointmentId, blockId) {
  const appt = getAppointment(db, appointmentId);
  if (appt.attendance === ATTENDANCE.FALTA) {
    throw new AppError(409, 'O aluno está com falta neste atendimento. Corrija a presença antes de marcar o treino.');
  }
  const bid = Number(blockId);
  if (!plannedBlockIds(db, appt).includes(bid)) {
    throw new AppError(422, 'Este bloco não está previsto para o atendimento.');
  }
  const active = db.prepare('SELECT id FROM executions WHERE appointment_id = ? AND block_id = ? AND reverted_at IS NULL')
    .get(appointmentId, bid);
  if (active) throw new AppError(409, 'Este bloco já está marcado como realizado.');
  const block = db.prepare('SELECT id, name FROM blocks WHERE id = ?').get(bid);
  const items = blockItems(db, bid);
  const doneAt = nowIso();
  const effectiveItems = applyOverrides(items, loadOverridesByBlock(db, appointmentId, bid));
  const snapshot = makeExecutionSnapshot({ ...block, items: effectiveItems });
  tx(db, () => {
    db.prepare('INSERT INTO executions (appointment_id, student_id, block_id, done_at, snapshot) VALUES (?, ?, ?, ?, ?)')
      .run(appointmentId, appt.student_id, bid, doneAt, JSON.stringify(snapshot));
    const insItem = db.prepare('INSERT OR IGNORE INTO execution_items (appointment_id, block_id, block_item_id, exercise_id, done_at) VALUES (?, ?, ?, ?, ?)');
    for (const it of items) {
      insItem.run(appointmentId, bid, it.id, it.exercise_id, doneAt);
    }
  });
  return getAppointmentView(db, appointmentId);
}

/** Desfaz uma marcação. O registro é mantido com a data em que foi desfeito. */
export function revertExecution(db, executionId) {
  const e = db.prepare('SELECT * FROM executions WHERE id = ?').get(executionId);
  if (!e) throw notFound('Registro de execução');
  if (e.reverted_at) throw new AppError(409, 'Esta marcação já foi desfeita.');
  tx(db, () => {
    db.prepare('UPDATE executions SET reverted_at = ? WHERE id = ?').run(nowIso(), executionId);
    db.prepare('DELETE FROM execution_items WHERE appointment_id = ? AND block_id = ?').run(e.appointment_id, e.block_id);
  });
  return getAppointmentView(db, e.appointment_id);
}

/** Marca ou desmarca uma atividade individual do bloco, sincronizando a execução do bloco. */
export function toggleExecutionItem(db, appointmentId, { blockId, itemId, done }) {
  const { appt, bid, items, target } = resolvePlannedBlockItem(
    db,
    appointmentId,
    blockId,
    itemId,
    'O aluno está com falta neste atendimento. Corrija a presença antes de marcar o treino.',
  );
  tx(db, () => {
    const now = nowIso();
    const activeExec = db.prepare('SELECT id, done_at FROM executions WHERE appointment_id = ? AND block_id = ? AND reverted_at IS NULL')
      .get(appointmentId, bid);
    if (done) {
      const ov = db.prepare('SELECT exercise_id FROM appointment_item_overrides WHERE appointment_id = ? AND block_id = ? AND block_item_id = ?')
        .get(appointmentId, bid, target.id);
      const effectiveExerciseId = ov ? ov.exercise_id : target.exercise_id;
      db.prepare('INSERT OR IGNORE INTO execution_items (appointment_id, block_id, block_item_id, exercise_id, done_at) VALUES (?, ?, ?, ?, ?)')
        .run(appointmentId, bid, target.id, effectiveExerciseId, now);
      const doneIds = new Set(
        db.prepare('SELECT block_item_id FROM execution_items WHERE appointment_id = ? AND block_id = ?')
          .all(appointmentId, bid)
          .map((r) => r.block_item_id),
      );
      if (items.length > 0 && items.every((it) => doneIds.has(it.id)) && !activeExec) {
        const block = db.prepare('SELECT id, name FROM blocks WHERE id = ?').get(bid);
        const effectiveItems = applyOverrides(items, loadOverridesByBlock(db, appointmentId, bid));
        const snapshot = makeExecutionSnapshot({ ...block, items: effectiveItems });
        db.prepare('INSERT INTO executions (appointment_id, student_id, block_id, done_at, snapshot) VALUES (?, ?, ?, ?, ?)')
          .run(appointmentId, appt.student_id, bid, now, JSON.stringify(snapshot));
      }
    } else {
      const { n: existingCount } = db.prepare('SELECT COUNT(*) AS n FROM execution_items WHERE appointment_id = ? AND block_id = ?')
        .get(appointmentId, bid);
      if (activeExec && existingCount === 0) {
        const seedOther = db.prepare('INSERT OR IGNORE INTO execution_items (appointment_id, block_id, block_item_id, exercise_id, done_at) VALUES (?, ?, ?, ?, ?)');
        for (const it of items) {
          if (it.id !== target.id) seedOther.run(appointmentId, bid, it.id, it.exercise_id, activeExec.done_at);
        }
      }
      db.prepare('DELETE FROM execution_items WHERE appointment_id = ? AND block_id = ? AND block_item_id = ?')
        .run(appointmentId, bid, target.id);
      if (activeExec) {
        db.prepare('UPDATE executions SET reverted_at = ? WHERE id = ?').run(now, activeExec.id);
      }
    }
  });
  return getAppointmentView(db, appointmentId);
}

/** Ajusta séries, repetições, carga, descanso ou exercício substituto apenas para este atendimento (sem alterar o bloco compartilhado). */
export function adjustExecutionItem(db, appointmentId, { blockId, itemId, sets, reps, load, rest, exerciseId }) {
  const { bid, items, target } = resolvePlannedBlockItem(
    db,
    appointmentId,
    blockId,
    itemId,
    'O aluno está com falta neste atendimento. Corrija a presença antes de ajustar o treino.',
  );

  let nextExerciseId;
  if (exerciseId !== undefined && exerciseId !== null && exerciseId !== '') {
    const parsed = Number(exerciseId);
    const exists = Number.isInteger(parsed) && db.prepare('SELECT id FROM exercises WHERE id = ?').get(parsed);
    if (!exists) {
      throw new AppError(422, 'Exercício substituto não encontrado.');
    }
    nextExerciseId = parsed;
  } else {
    const existingOv = db.prepare('SELECT exercise_id FROM appointment_item_overrides WHERE appointment_id = ? AND block_id = ? AND block_item_id = ?')
      .get(appointmentId, bid, target.id);
    nextExerciseId = existingOv ? existingOv.exercise_id : target.exercise_id;
  }

  const nextSets = sets === undefined || sets === null || sets === '' ? target.sets : Number(sets);
  if (!Number.isInteger(nextSets) || nextSets < 1 || nextSets > 20) {
    throw new AppError(422, 'Séries: número inteiro de 1 a 20.');
  }
  const nextReps = String(reps ?? target.reps).trim();
  if (!nextReps || nextReps.length > 40) {
    throw new AppError(422, 'Informe as repetições (até 40 caracteres).');
  }
  const nextLoad = String(load ?? '').trim();
  if (nextLoad.length > 40) {
    throw new AppError(422, 'Carga: máximo de 40 caracteres.');
  }
  const nextRest = String(rest ?? '').trim();
  if (nextRest.length > 40) {
    throw new AppError(422, 'Descanso: máximo de 40 caracteres.');
  }

  tx(db, () => {
    const sameAsPrescribed = (
      nextExerciseId === target.exercise_id &&
      nextSets === target.sets &&
      nextReps === target.reps &&
      nextLoad === (target.load ?? '') &&
      nextRest === (target.rest ?? '')
    );
    if (sameAsPrescribed) {
      db.prepare('DELETE FROM appointment_item_overrides WHERE appointment_id = ? AND block_id = ? AND block_item_id = ?')
        .run(appointmentId, bid, target.id);
    } else {
      db.prepare(`
        INSERT INTO appointment_item_overrides (appointment_id, block_id, block_item_id, exercise_id, sets, reps, load, rest, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(appointment_id, block_id, block_item_id) DO UPDATE SET
          exercise_id = excluded.exercise_id,
          sets = excluded.sets,
          reps = excluded.reps,
          load = excluded.load,
          rest = excluded.rest,
          updated_at = excluded.updated_at`)
        .run(appointmentId, bid, target.id, nextExerciseId, nextSets, nextReps, nextLoad, nextRest, nowIso());
    }
    const activeExec = db.prepare('SELECT id FROM executions WHERE appointment_id = ? AND block_id = ? AND reverted_at IS NULL')
      .get(appointmentId, bid);
    if (activeExec) {
      const block = db.prepare('SELECT id, name FROM blocks WHERE id = ?').get(bid);
      const effectiveItems = applyOverrides(items, loadOverridesByBlock(db, appointmentId, bid));
      const snapshot = makeExecutionSnapshot({ ...block, items: effectiveItems });
      db.prepare('UPDATE executions SET snapshot = ? WHERE id = ?').run(JSON.stringify(snapshot), activeExec.id);
    }
  });
  return getAppointmentView(db, appointmentId);
}

/** Feedback rápido pós-treino: RPE (1–10), nível/região de dor e nota da sessão. */
export function saveSessionFeedback(db, appointmentId, payload = {}) {
  const appt = getAppointment(db, appointmentId);
  if (appt.attendance === ATTENDANCE.FALTA) {
    throw new AppError(409, 'Falta registrada não recebe feedback de sessão.');
  }

  let rpe = null;
  if (payload.rpe !== null && payload.rpe !== undefined && payload.rpe !== '') {
    const n = Number(payload.rpe);
    if (!Number.isInteger(n) || n < 1 || n > 10) {
      throw new AppError(400, 'RPE deve ser um número entre 1 e 10.');
    }
    rpe = n;
  }

  const painLevel = payload.pain_level ?? 'nenhuma';
  if (!PAIN_LEVELS.includes(painLevel)) {
    throw new AppError(400, 'Nível de dor inválido.');
  }

  const painRegion = painLevel === 'nenhuma'
    ? ''
    : String(payload.pain_region ?? '').trim().slice(0, 80);
  const notes = String(payload.notes ?? '').trim().slice(0, 500);

  if (rpe === null && painLevel === 'nenhuma' && !notes) {
    db.prepare('DELETE FROM session_feedback WHERE appointment_id = ?').run(appointmentId);
  } else {
    db.prepare(`
      INSERT INTO session_feedback (appointment_id, student_id, rpe, pain_level, pain_region, notes, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(appointment_id) DO UPDATE SET
        student_id = excluded.student_id,
        rpe = excluded.rpe,
        pain_level = excluded.pain_level,
        pain_region = excluded.pain_region,
        notes = excluded.notes,
        updated_at = excluded.updated_at
    `).run(appointmentId, appt.student_id, rpe, painLevel, painRegion, notes, nowIso());
  }

  return getAppointmentView(db, appointmentId);
}

/** Relatório de frequência: lista e totais por aluno, sem métricas complexas. */
export function attendanceReport(db, { from, to, studentId } = {}) {
  const today = toISODate();
  to = isValidDate(to) ? to : today;
  from = isValidDate(from) ? from : addDays(to, -29);
  if (from > to) throw new AppError(400, 'A data inicial deve ser anterior à final.');
  ensureRange(db, from, to < today ? to : today);
  const rows = db.prepare(`${APPT_SELECT}
    WHERE a.date BETWEEN ? AND ? ${studentId ? 'AND a.student_id = ?' : ''}
    ORDER BY a.date DESC, a.start_time DESC`).all(...[from, to, ...(studentId ? [Number(studentId)] : [])]);
  const byStudent = new Map();
  for (const r of rows) {
    if (!byStudent.has(r.student_id)) byStudent.set(r.student_id, { student_id: r.student_id, student_name: r.student_name, rows: [] });
    byStudent.get(r.student_id).rows.push(r);
  }
  const students = [...byStudent.values()]
    .map((s) => ({ student_id: s.student_id, student_name: s.student_name, ...summarizeAttendance(s.rows) }))
    .sort((a, b) => a.student_name.localeCompare(b.student_name, 'pt-BR'));
  return { from, to, rows, students, totals: summarizeAttendance(rows) };
}

/** Atendimentos já encerrados sem registro de presença (últimos 14 dias). */
export function pendingAttendance(db, now = new Date()) {
  const today = toISODate(now);
  const from = addDays(today, -14);
  ensureRange(db, from, today);
  const nowMin = minutesOfDay(now);
  return db.prepare(`${APPT_SELECT} WHERE a.attendance = 'pendente' AND a.date BETWEEN ? AND ?
                     ORDER BY a.date DESC, a.start_time DESC`).all(from, today)
    .filter((a) => a.date < today || parseTime(a.start_time) + a.duration_min <= nowMin);
}

/** Histórico real de carga e progressão por exercício a partir das execuções registradas. */
export function studentLoadProgression(db, studentId) {
  const sid = Number(studentId);
  if (!db.prepare('SELECT 1 FROM students WHERE id = ?').get(sid)) {
    throw notFound('Aluno');
  }
  const legacyRows = db.prepare(`
    SELECT ei.exercise_id, e.name AS exercise_name, e.category, a.date, a.start_time, ei.done_at,
           COALESCE(o.sets, bi.sets) AS sets,
           COALESCE(o.reps, bi.reps, '') AS reps,
           COALESCE(o.load, bi.load, '') AS load
    FROM execution_items ei
    JOIN appointments a ON a.id = ei.appointment_id
    JOIN exercises e ON e.id = ei.exercise_id
    LEFT JOIN appointment_item_overrides o
      ON o.appointment_id = ei.appointment_id AND o.block_id = ei.block_id AND o.block_item_id = ei.block_item_id
    LEFT JOIN block_items bi ON bi.id = ei.block_item_id
    WHERE a.student_id = ?
    ORDER BY a.date ASC, a.start_time ASC, ei.done_at ASC, ei.id ASC
  `).all(sid);
  // Marcações por exercício (ADR-0008) entram na mesma progressão, em ordem cronológica.
  const rows = [...legacyRows, ...markedExerciseRows(db, sid)]
    .sort((a, b) => a.date.localeCompare(b.date)
      || a.start_time.localeCompare(b.start_time)
      || String(a.done_at).localeCompare(String(b.done_at)));
  return summarizeLoadProgression(rows);
}
