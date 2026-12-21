// Operações do celular para as telas de marcação e presença (ADR-0002 §2, §8) e a versão otimista da tela
// enquanto a operação está só na fila. Funções puras: a tela grava na fila (enqueueOp) e chama a API.
import { makeOp } from './sync-queue.js';
import { trainingProgress } from '../../shared/domain/training-progress.js';

/** Marcar um exercício (mark_uid = uid novo, chave de idempotência). */
export function markOp(appt, block, item, position, { uid, now = new Date() }) {
  return makeOp('exercise_mark.set', {
    mark_uid: uid,
    appointment_id: appt.id,
    block_id: block.id,
    position,
    exercise_id: item.exercise_id,
    snapshot: {
      block_id: block.id,
      block_name: block.name,
      position,
      exercise_id: item.exercise_id,
      exercise_name: item.exercise_name,
      sets: item.sets,
      reps: item.reps,
      load: item.load ?? '',
      rest: item.rest ?? '',
      notes: item.notes ?? '',
    },
  }, { uid, now });
}

/** Desmarcar: aponta a marcação pelo uid dela. */
export function undoOp(mark, { uid, now = new Date() }) {
  return makeOp('exercise_mark.undo', { mark_uid: mark.uid }, { uid, now });
}

/** Presença ou falta. base_version = a versão que a tela viu (ADR-0002 §6). */
export function attendanceOp(appt, status, { uid, now = new Date() }) {
  return makeOp('attendance.set', { appointment_id: appt.id, status }, { uid, now, baseVersion: appt.version ?? 0 });
}

/** Avaliação física nova lançada no celular (CA-11.7). assessment_uid = op_uid: chave de idempotência do envio. */
export function assessmentOp(studentId, { date, notes = '', values }, { uid, now = new Date() }) {
  return makeOp('assessment.create', {
    assessment_uid: uid,
    student_id: studentId,
    date,
    notes,
    values,
  }, { uid, now });
}

/** Atendimento com a marcação (mark) ou sem ela (null) no exercício da posição, e o progresso recalculado. */
export function optimisticMark(appt, blockId, position, mark) {
  return {
    ...appt,
    blocks: appt.blocks.map((block) => {
      if (block.id !== blockId) return block;
      const items = block.items.map((item, i) => (i === position ? { ...item, mark, done: !!mark } : item));
      const progress = trainingProgress(items.map((item) => item.done));
      return { ...block, items, progress, done_count: progress.done, total_count: progress.total, completed: progress.complete };
    }),
  };
}

/** Atendimento com a presença nova (versão otimista). */
export function optimisticAttendance(appt, status) {
  return { ...appt, attendance: status };
}
