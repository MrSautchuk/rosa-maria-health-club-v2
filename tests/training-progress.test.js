// Testes da função pura de andamento do treino (ADR-0008, RN-12, CA-19.4, T-08.1).
// Arquivo novo da tarefa #87. Sem banco e sem tela.
import { describe, it, expect } from 'vitest';
import { trainingProgress, progressLabel } from '../shared/domain/training-progress.js';

describe('selo de andamento "n/m exercícios"', () => {
  it('usa o plural a partir de dois exercícios', () => {
    expect(progressLabel(1, 2)).toBe('1/2 exercícios');
    expect(progressLabel(0, 3)).toBe('0/3 exercícios');
  });

  it('usa o singular quando o treino tem um exercício (T-08.1)', () => {
    expect(progressLabel(0, 1)).toBe('0/1 exercício');
    expect(progressLabel(1, 1)).toBe('1/1 exercício');
  });
});

describe('trainingProgress (RN-12)', () => {
  it('conta os exercícios marcados', () => {
    expect(trainingProgress([true, false, true])).toEqual({ done: 2, total: 3, complete: false, label: '2/3 exercícios' });
  });

  it('o treino só é realizado quando todos os exercícios estão marcados', () => {
    expect(trainingProgress([true, true]).complete).toBe(true);
    expect(trainingProgress([true, false]).complete).toBe(false);
  });

  it('desmarcar um exercício de treino completo volta para não realizado', () => {
    expect(trainingProgress([true, true]).complete).toBe(true);
    expect(trainingProgress([false, true]).complete).toBe(false);
  });

  it('treino sem exercício nunca conta como realizado', () => {
    expect(trainingProgress([])).toEqual({ done: 0, total: 0, complete: false, label: '0/0 exercícios' });
  });
});
