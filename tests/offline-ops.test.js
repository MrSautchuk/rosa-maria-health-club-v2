// Operações do celular para marcação e presença (ADR-0002 §2, §6, §8) e a versão otimista da tela.
import { describe, it, expect } from 'vitest';
import { markOp, undoOp, attendanceOp, optimisticMark, optimisticAttendance } from '../src/lib/offline-ops.js';

const UID = '11111111-1111-4111-8111-111111111111';
const NOW = new Date('2026-12-20T10:00:00.000Z');
const appt = {
  id: 7, attendance: 'pendente', version: 4,
  blocks: [{
    id: 3, name: 'Treino A',
    items: [
      { id: 1, exercise_id: 10, exercise_name: 'Agachamento', sets: 3, reps: '10', done: false, mark: null },
      { id: 2, exercise_id: 11, exercise_name: 'Remada', sets: 3, reps: '12', done: false, mark: null },
    ],
    progress: { done: 0, total: 2, complete: false, label: '0/2' },
  }],
};

describe('markOp e undoOp', () => {
  it('marcar leva o uid, a posição e a fotografia do exercício', () => {
    const op = markOp(appt, appt.blocks[0], appt.blocks[0].items[0], 0, { uid: UID, now: NOW });
    expect(op.kind).toBe('exercise_mark.set');
    expect(op.op_uid).toBe(UID);
    expect(op.payload).toMatchObject({ mark_uid: UID, appointment_id: 7, block_id: 3, position: 0, exercise_id: 10 });
    expect(op.payload.snapshot.exercise_name).toBe('Agachamento');
  });

  it('desmarcar aponta a marcação pelo uid dela', () => {
    const op = undoOp({ uid: UID }, { uid: '22222222-2222-4222-8222-222222222222', now: NOW });
    expect(op).toMatchObject({ kind: 'exercise_mark.undo', payload: { mark_uid: UID } });
  });
});

describe('attendanceOp', () => {
  it('leva a versão que a tela viu como base_version', () => {
    const op = attendanceOp(appt, 'presente', { uid: UID, now: NOW });
    expect(op).toMatchObject({ kind: 'attendance.set', base_version: 4, payload: { appointment_id: 7, status: 'presente' } });
  });

  it('sem versão na tela, usa 0', () => {
    expect(attendanceOp({ id: 7 }, 'falta', { uid: UID, now: NOW }).base_version).toBe(0);
  });
});

describe('versão otimista da tela', () => {
  it('marca o exercício e recalcula o progresso do treino', () => {
    const mark = { uid: UID, done_at: NOW.toISOString() };
    const next = optimisticMark(appt, 3, 0, mark);
    const block = next.blocks[0];
    expect(block.items[0]).toMatchObject({ done: true, mark });
    expect(block.progress).toEqual({ done: 1, total: 2, complete: false, label: expect.any(String) });
    expect(block.done_count).toBe(1);
    expect(appt.blocks[0].items[0].done).toBe(false);
  });

  it('desmarcar (mark nulo) volta o exercício e o progresso', () => {
    const marked = optimisticMark(appt, 3, 1, { uid: UID, done_at: 'x' });
    const back = optimisticMark(marked, 3, 1, null);
    expect(back.blocks[0].items[1]).toMatchObject({ done: false, mark: null });
    expect(back.blocks[0].progress.done).toBe(0);
  });

  it('presença otimista muda só o status', () => {
    expect(optimisticAttendance(appt, 'falta').attendance).toBe('falta');
    expect(appt.attendance).toBe('pendente');
  });
});
