// Avaliação física lançada no celular entra na fila como assessment.create (CA-11.7, ADR-0002 §2, §5).
// O formato é o que server/services/sync-push.js espera: assessment_uid, student_id, date, values.
import { describe, it, expect } from 'vitest';
import { assessmentOp } from '../src/lib/offline-ops.js';
import { enqueue, OP_KINDS } from '../src/lib/sync-queue.js';

const UID = '22222222-2222-4222-8222-222222222222';
const NOW = new Date('2026-12-20T10:00:00.000Z');
const form = { date: '2026-12-20', notes: 'Chegou cansada', values: { 1: '64,5', 2: '' } };

describe('assessmentOp', () => {
  it('monta a operação assessment.create com a chave de idempotência igual ao uid', () => {
    const op = assessmentOp(7, form, { uid: UID, now: NOW });
    expect(op.kind).toBe('assessment.create');
    expect(OP_KINDS).toContain(op.kind);
    expect(op.op_uid).toBe(UID);
    expect(op.format).toBe(1);
    expect(op.created_at).toBe(NOW.toISOString());
    expect(op.payload).toEqual({
      assessment_uid: UID,
      student_id: 7,
      date: '2026-12-20',
      notes: 'Chegou cansada',
      values: { 1: '64,5', 2: '' },
    });
  });

  it('observação ausente vira texto vazio e não entra base_version', () => {
    const op = assessmentOp(7, { date: '2026-12-20', values: { 1: '60' } }, { uid: UID, now: NOW });
    expect(op.payload.notes).toBe('');
    expect(op).not.toHaveProperty('base_version');
  });

  it('entra na fila uma única vez mesmo que a mesma operação seja gravada de novo', () => {
    const op = assessmentOp(7, form, { uid: UID, now: NOW });
    const once = enqueue([], op);
    const twice = enqueue(once, op);
    expect(twice).toHaveLength(1);
    expect(twice[0]).toMatchObject({ op_uid: UID, kind: 'assessment.create', attempts: 0 });
  });
});
