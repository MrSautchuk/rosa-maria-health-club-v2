// Textos e rótulos da tela de remarcação (W11, textos-da-interface.md T-11). Funções puras, sem DOM.
import { WEEKDAYS_SHORT, weekdayOf, formatDateBR } from '../../../shared/domain/time.js';

/** "seg 30/11" */
export const shortDay = (iso) => `${WEEKDAYS_SHORT[weekdayOf(iso)].toLowerCase()} ${formatDateBR(iso).slice(0, 5)}`;

/** T-11.1: "Falta de seg 30/11 às 07:30" */
export const absenceLine = (date, startTime) => `Falta de ${shortDay(date)} às ${startTime}`;

/** T-11.3: motivo da sugestão. */
export const REASON_TEXT = Object.freeze({
  same_regular_time: 'Mesmo horário de sempre',
  nearest_time: 'Mais perto do horário de sempre',
});

/** T-11.4: "Vaga · 2/4" ou "Lotado · 4/4" (visível) e a versão para leitor de tela. */
export function occupancyText(occupancy, capacity) {
  const full = occupancy >= capacity;
  return {
    visible: `${full ? 'Lotado' : 'Vaga'} · ${occupancy}/${capacity}`,
    spoken: full ? `Lotado, ${occupancy} de ${capacity} ocupados` : `Com vaga, ${occupancy} de ${capacity} ocupados`,
    full,
  };
}

/** T-11.7: corpo do diálogo de horário lotado. */
export function crowdedBody(date, startTime, occupancy) {
  return `${shortDay(date)} às ${startTime} já tem ${occupancy} alunos. Remarcar mesmo assim?`;
}

/** T-11.8: confirmação após remarcar. */
export function doneText(studentName, date, startTime) {
  return `Remarcação criada: ${studentName} em ${shortDay(date)} às ${startTime}.`;
}

/** Número de sugestões que a tela mostra no topo (RN-09). */
export const SUGGESTION_CARDS = 3;
