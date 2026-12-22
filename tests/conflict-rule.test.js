// Testes da regra de conflito de alterações (RN-01, RF-12, ADR-0002 §6): funções puras em shared/domain.
import { describe, it, expect } from 'vitest';
import {
  isConcurrentChange, resolveAttendanceConflict, canSwapConflict,
} from '../shared/domain/conflict-rule.js';

describe('isConcurrentChange (ADR-0002 §6, passos 1 e 2)', () => {
  it('sem mudança de versão não há conflito', () => {
    expect(isConcurrentChange({ baseVersion: 2, currentVersion: 2, lastChangedBy: 'computer', deviceLabel: 'Android' })).toBe(false);
  });

  it('versão mudou pelo próprio aparelho não é conflito consigo mesmo', () => {
    expect(isConcurrentChange({ baseVersion: 1, currentVersion: 2, lastChangedBy: 'Android', deviceLabel: 'Android' })).toBe(false);
  });

  it('versão mudou no computador (ou em outro aparelho) é conflito', () => {
    expect(isConcurrentChange({ baseVersion: 1, currentVersion: 2, lastChangedBy: 'computer', deviceLabel: 'Android' })).toBe(true);
    expect(isConcurrentChange({ baseVersion: 1, currentVersion: 3, lastChangedBy: 'iPhone', deviceLabel: 'Android' })).toBe(true);
  });
});

describe('resolveAttendanceConflict (RN-01)', () => {
  const base = { serverValue: 'presente', serverChangedAt: '2026-12-20T10:00:00.000Z', deviceChangedAt: '2026-12-20T11:00:00.000Z', hasReschedule: false };

  it('vale a alteração mais recente (celular mais novo)', () => {
    expect(resolveAttendanceConflict({ ...base, deviceValue: 'falta' })).toEqual({ winner: 'device', rule: 'latest_wins' });
  });

  it('vale o computador quando a alteração dele é a mais recente', () => {
    const input = { ...base, deviceValue: 'falta', deviceChangedAt: '2026-12-20T09:00:00.000Z' };
    expect(resolveAttendanceConflict(input)).toEqual({ winner: 'server', rule: 'latest_wins' });
  });

  it('empate de horário vale o computador', () => {
    const input = { ...base, deviceValue: 'falta', deviceChangedAt: base.serverChangedAt };
    expect(resolveAttendanceConflict(input)).toEqual({ winner: 'server', rule: 'latest_wins' });
  });

  it('exceção: falta remarcada no computador × presença do celular vale a falta', () => {
    const input = {
      serverValue: 'falta',
      serverChangedAt: '2026-12-20T10:00:00.000Z',
      deviceValue: 'presente',
      deviceChangedAt: '2026-12-20T11:00:00.000Z',
      hasReschedule: true,
    };
    expect(resolveAttendanceConflict(input)).toEqual({ winner: 'server', rule: 'absence_rescheduled' });
  });

  it('a exceção só vale com remarcação: sem ela, a regra geral decide', () => {
    const input = {
      serverValue: 'falta',
      serverChangedAt: '2026-12-20T10:00:00.000Z',
      deviceValue: 'presente',
      deviceChangedAt: '2026-12-20T11:00:00.000Z',
      hasReschedule: false,
    };
    expect(resolveAttendanceConflict(input)).toEqual({ winner: 'device', rule: 'latest_wins' });
  });

  it('a exceção só vale para presença do celular contra falta remarcada', () => {
    const input = {
      serverValue: 'falta',
      serverChangedAt: '2026-12-20T10:00:00.000Z',
      deviceValue: 'falta',
      deviceChangedAt: '2026-12-20T11:00:00.000Z',
      hasReschedule: true,
    };
    expect(resolveAttendanceConflict(input)).toEqual({ winner: 'device', rule: 'latest_wins' });
  });
});

describe('canSwapConflict (troca pela outra versão, RN-E3)', () => {
  const appointment = { kind: 'both_changed', entityType: 'appointment' };

  it('troca presença que não tem remarcação', () => {
    expect(canSwapConflict({ ...appointment, currentValue: 'presente', targetValue: 'falta', hasReschedule: false })).toBe(true);
  });

  it('não troca falta remarcada por presença', () => {
    expect(canSwapConflict({ ...appointment, currentValue: 'falta', targetValue: 'presente', hasReschedule: true })).toBe(false);
  });

  it('troca de presença para falta mesmo com remarcação (a regra só trava a saída da falta)', () => {
    expect(canSwapConflict({ ...appointment, currentValue: 'presente', targetValue: 'falta', hasReschedule: true })).toBe(true);
  });

  it('conflito recusado não tem outra versão para trocar', () => {
    expect(canSwapConflict({ kind: 'rejected', entityType: 'appointment', currentValue: 'presente', targetValue: 'falta', hasReschedule: false })).toBe(false);
  });

  it('só conflito de presença de atendimento pode trocar nesta etapa', () => {
    expect(canSwapConflict({ kind: 'both_changed', entityType: 'exercise_mark', currentValue: 'feito', targetValue: 'nao', hasReschedule: false })).toBe(false);
  });
});
