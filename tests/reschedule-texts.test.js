// Textos da tela de remarcação (W11, T-11): funções puras, sem DOM.
import { describe, it, expect } from 'vitest';
import {
  shortDay, absenceLine, occupancyText, crowdedBody, doneText, REASON_TEXT,
} from '../src/features/reschedule/reschedule-texts.js';

describe('textos da remarcação (T-11)', () => {
  it('dia curto e linha da falta (T-11.1)', () => {
    expect(shortDay('2026-11-30')).toBe('seg 30/11');
    expect(absenceLine('2026-11-30', '07:30')).toBe('Falta de seg 30/11 às 07:30');
  });

  it('ocupação visível e para leitor de tela (T-11.4, CA-18.4)', () => {
    expect(occupancyText(2, 4)).toEqual({
      visible: 'Vaga · 2/4', spoken: 'Com vaga, 2 de 4 ocupados', full: false,
    });
    expect(occupancyText(4, 4)).toMatchObject({ visible: 'Lotado · 4/4', spoken: 'Lotado, 4 de 4 ocupados', full: true });
  });

  it('motivo da sugestão, corpo do lotado e confirmação (T-11.3, T-11.7, T-11.8)', () => {
    expect(REASON_TEXT.same_regular_time).toBe('Mesmo horário de sempre');
    expect(REASON_TEXT.nearest_time).toBe('Mais perto do horário de sempre');
    expect(crowdedBody('2026-11-30', '07:30', 4)).toBe('seg 30/11 às 07:30 já tem 4 alunos. Remarcar mesmo assim?');
    expect(doneText('Ana Souza', '2026-11-30', '07:30')).toBe('Remarcação criada: Ana Souza em seg 30/11 às 07:30.');
  });
});
