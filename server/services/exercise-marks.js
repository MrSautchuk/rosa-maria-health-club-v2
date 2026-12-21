// Marcar e desmarcar exercício por exercício no atendimento (ADR-0008, RF-19, RN-E5, RN-E6).
// Cada toque é uma linha em exercise_marks, identificada pelo uid criado na tela (idempotente).
import { nowIso } from '../db.js';
import { AppError, notFound } from './errors.js';
import { blockItems } from './blocks.js';
import { ATTENDANCE } from '../../shared/domain/attendance.js';
import {
  getAppointment, getAppointmentView, plannedBlockIds, loadOverridesByBlock, applyOverrides,
} from './appointments.js';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Textos T-08.7 e da regra de falta (textos-da-interface.md).
const FALTA_LOCK_MESSAGE = 'Falta registrada: os exercícios ficam travados. Para marcar, mude para Presente.';
// Conflito simples: a posição não aponta mais para o mesmo exercício (o treino foi editado).
const CHANGED_TRAINING_MESSAGE = 'O treino mudou depois que a tela foi aberta. Atualize a tela e marque de novo.';

function assertValidUid(uid) {
  if (!UUID_PATTERN.test(String(uid ?? ''))) throw new AppError(422, 'Identificador da marcação inválido.');
}

function validateMarkInput(input) {
  assertValidUid(input.uid);
  const blockId = Number(input.block_id);
  const position = Number(input.position);
  const exerciseId = Number(input.exercise_id);
  if (!Number.isInteger(blockId) || blockId <= 0) throw new AppError(422, 'Bloco inválido.');
  if (!Number.isInteger(position) || position < 0) throw new AppError(422, 'Posição do exercício inválida.');
  if (!Number.isInteger(exerciseId) || exerciseId <= 0) throw new AppError(422, 'Exercício inválido.');
  return { uid: input.uid, blockId, position, exerciseId };
}

// Falta registrada trava as marcações (CA-19.1, T-08.7). Vale para marcar e para desmarcar.
function assertNotLocked(appt) {
  if (appt.attendance === ATTENDANCE.FALTA) throw new AppError(409, FALTA_LOCK_MESSAGE);
}

/** Exercício do treino na posição informada, já com o ajuste deste atendimento (substituição, séries...). */
function findTargetItem(db, appt, blockId, position) {
  if (!plannedBlockIds(db, appt).includes(blockId)) {
    throw new AppError(422, 'Este bloco não está previsto para o atendimento.');
  }
  const items = applyOverrides(blockItems(db, blockId), loadOverridesByBlock(db, appt.id, blockId));
  const item = items[position];
  if (!item) throw new AppError(422, 'Este exercício não pertence ao bloco.');
  return item;
}

/** Fotografia do exercício no momento da marcação (RN-E5): mudar o treino depois não altera o passado. */
function makeMarkSnapshot(blockName, item, position) {
  return {
    block_id: item.block_id,
    block_name: blockName,
    position,
    exercise_id: item.exercise_id,
    exercise_name: item.exercise_name,
    sets: item.sets,
    reps: item.reps,
    load: item.load ?? '',
    rest: item.rest ?? '',
    notes: item.notes ?? '',
  };
}

function insertMark(db, appt, { uid, blockId, position, exerciseId }, origin) {
  const item = findTargetItem(db, appt, blockId, position);
  if (item.exercise_id !== exerciseId) throw new AppError(409, CHANGED_TRAINING_MESSAGE);
  const block = db.prepare('SELECT id, name FROM blocks WHERE id = ?').get(blockId);
  const snapshot = makeMarkSnapshot(block.name, item, position);
  db.prepare(`
    INSERT INTO exercise_marks (uid, appointment_id, student_id, block_id, position, exercise_id, snapshot, done_at, origin)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(uid, appt.id, appt.student_id, blockId, position, exerciseId, JSON.stringify(snapshot), nowIso(), origin);
}

/**
 * Marca um exercício feito. Idempotente: o mesmo uid, ou um exercício que já tem marcação ativa,
 * devolve o atendimento sem criar outra linha (contrato markExercise).
 */
export function markExercise(db, appointmentId, input = {}, origin = 'computer') {
  const data = validateMarkInput(input);
  const appt = getAppointment(db, appointmentId);
  assertNotLocked(appt);
  const sameUid = db.prepare('SELECT 1 FROM exercise_marks WHERE uid = ?').get(data.uid);
  if (sameUid) return getAppointmentView(db, appointmentId);
  const alreadyActive = db.prepare(`
    SELECT 1 FROM exercise_marks
    WHERE appointment_id = ? AND block_id = ? AND position = ? AND undone_at IS NULL`)
    .get(appointmentId, data.blockId, data.position);
  if (!alreadyActive) insertMark(db, appt, data, origin);
  return getAppointmentView(db, appointmentId);
}

/** Desmarca: grava undone_at e mantém a linha (RN-E6). Desmarcar de novo não faz nada (idempotente). */
export function undoExerciseMark(db, uid, origin = 'computer') {
  assertValidUid(uid);
  const mark = db.prepare('SELECT * FROM exercise_marks WHERE uid = ?').get(uid);
  if (!mark) throw notFound('Marcação');
  if (!mark.undone_at) {
    assertNotLocked(getAppointment(db, mark.appointment_id));
    db.prepare('UPDATE exercise_marks SET undone_at = ?, undone_origin = ? WHERE id = ?')
      .run(nowIso(), origin, mark.id);
  }
  return getAppointmentView(db, mark.appointment_id);
}
