// Fila de envio do celular (ADR-0002 §2, §3, §5): funções puras, sem navegador nem rede.
import { describe, it, expect } from 'vitest';
import {
  makeOp, enqueue, sendOrder, nextBatch, buildPushBody, applyResults, markAttempt, backoffMs, pendingCount, BATCH_SIZE,
} from '../src/lib/sync-queue.js';

const UID_A = '11111111-1111-4111-8111-111111111111';
const UID_B = '22222222-2222-4222-8222-222222222222';
const UID_C = '33333333-3333-4333-8333-333333333333';

const at = (iso) => new Date(iso);

describe('makeOp', () => {
  it('monta a operação no formato 1 com op_uid e hora do celular', () => {
    const op = makeOp('attendance.set', { appointment_id: 7, status: 'presente' }, { now: at('2026-12-20T10:00:00Z'), uid: UID_A, baseVersion: 3 });
    expect(op).toEqual({
      op_uid: UID_A, format: 1, kind: 'attendance.set', created_at: '2026-12-20T10:00:00.000Z',
      payload: { appointment_id: 7, status: 'presente' }, base_version: 3,
    });
  });

  it('recusa um tipo que o celular não cria (RN-02)', () => {
    expect(() => makeOp('appointment.create', {}, { uid: UID_A })).toThrow();
  });

  it('gera op_uid quando não recebe um', () => {
    const op = makeOp('exercise_mark.undo', { mark_uid: UID_A });
    expect(op.op_uid).toMatch(/^[0-9a-f-]{36}$/);
    expect(op).not.toHaveProperty('base_version');
  });
});

describe('enqueue', () => {
  it('acrescenta sem mexer na fila original e não repete um op_uid', () => {
    const first = makeOp('exercise_mark.undo', { mark_uid: UID_A }, { uid: UID_A });
    const q1 = enqueue([], first);
    const q2 = enqueue(q1, first);
    expect(q1).toHaveLength(1);
    expect(q2).toBe(q1);
  });
});

describe('ordem de envio e lotes', () => {
  const q = [
    { op_uid: UID_A, created_at: '2026-12-20T10:05:00.000Z', kind: 'attendance.set', format: 1, payload: {}, attempts: 0 },
    { op_uid: UID_B, created_at: '2026-12-20T10:01:00.000Z', kind: 'exercise_mark.set', format: 1, payload: {}, attempts: 0 },
    { op_uid: UID_C, created_at: '2026-12-20T10:01:00.000Z', kind: 'exercise_mark.undo', format: 1, payload: {}, attempts: 0 },
  ];

  it('envia pela hora do celular e, em empate, pela ordem da fila', () => {
    expect(sendOrder(q).map((op) => op.op_uid)).toEqual([UID_B, UID_C, UID_A]);
  });

  it('o lote tem no máximo 100 operações e sai sem o contador de tentativas', () => {
    const big = Array.from({ length: 150 }, (_, i) => ({
      op_uid: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
      created_at: `2026-12-20T10:${String(i % 60).padStart(2, '0')}:00.000Z`,
      kind: 'attendance.set', format: 1, payload: {}, attempts: 2,
    }));
    const batch = nextBatch(big);
    expect(batch).toHaveLength(BATCH_SIZE);
    expect(batch[0]).not.toHaveProperty('attempts');
    expect(buildPushBody('dev-1', batch)).toEqual({ device_id: 'dev-1', ops: batch });
  });
});

describe('applyResults', () => {
  const q = [
    { op_uid: UID_A, created_at: 'x', kind: 'attendance.set', format: 1, payload: {}, attempts: 0 },
    { op_uid: UID_B, created_at: 'y', kind: 'exercise_mark.set', format: 1, payload: {}, attempts: 0 },
    { op_uid: UID_C, created_at: 'z', kind: 'assessment.create', format: 1, payload: {}, attempts: 0 },
  ];

  it('tira da fila applied, conflict e rejected (resultado final) e devolve só o que pede atenção', () => {
    const { queue, settled } = applyResults(q, [
      { op_uid: UID_A, result: 'applied' },
      { op_uid: UID_B, result: 'conflict', winner: 'computer' },
    ]);
    expect(queue.map((op) => op.op_uid)).toEqual([UID_C]);
    expect(settled).toEqual([{ op_uid: UID_B, result: 'conflict', winner: 'computer' }]);
  });

  it('não tira da fila o que não teve resultado final', () => {
    const { queue } = applyResults(q, [{ op_uid: UID_A, result: 'pendente' }]);
    expect(queue).toHaveLength(3);
  });
});

describe('espera entre tentativas e contagem', () => {
  it('cresce 5 s, 15 s e 60 s, sem passar de 60 s', () => {
    expect([0, 1, 2, 3, 9].map(backoffMs)).toEqual([0, 5000, 15000, 60000, 60000]);
  });

  it('conta tentativas só das operações indicadas', () => {
    const q = [{ op_uid: UID_A, attempts: 0 }, { op_uid: UID_B, attempts: 1 }];
    const next = markAttempt(q, [UID_A]);
    expect(next.map((op) => op.attempts)).toEqual([1, 1]);
    expect(pendingCount(next)).toBe(2);
  });
});
