// Sugestões de remarcação de uma falta (RF-18, CA-18.2, RN-09). Função pura, sem banco.
// O serviço monta os horários da janela de 7 dias e chama buildRescheduleSuggestions.
import { addDays } from './time.js';
import { endTime } from './schedule.js';

export const SUGGESTION_LIMIT = 3;
export const AGENDA_DAYS = 7;
export const SUGGESTION_REASON = Object.freeze({ SAME_TIME: 'same_regular_time', NEAREST: 'nearest_time' });
export const SLOT_STATUS = Object.freeze({ FULL: 'full', FREE: 'free' });

/** Janela da agenda: hoje e os 6 dias seguintes (RN-09: próximos 7 dias). */
export function agendaDates(today) {
  return Array.from({ length: AGENDA_DAYS }, (_, i) => addDays(today, i));
}

/** Chave de um horário: 'AAAA-MM-DD|HH:MM'. */
export const slotKey = (date, startTime) => `${date}|${startTime}`;

const minutesOf = (hhmm) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** Um horário está lotado quando a ocupação chega à capacidade (CA-18.4: o texto acompanha a cor). */
export function slotStatus(occupancy, capacity) {
  return occupancy >= capacity ? SLOT_STATUS.FULL : SLOT_STATUS.FREE;
}

/**
 * Monta as sugestões e a agenda de 7 dias.
 * @param {object} input
 * @param {number} input.appointmentId atendimento em que o aluno faltou
 * @param {string} input.today 'AAAA-MM-DD', primeiro dia da agenda
 * @param {number} input.capacity capacidade do horário (RN-E1)
 * @param {{date: string, start_time: string}} input.absence horário regular do aluno na falta
 * @param {Array<{date: string, start_time: string, duration_min: number, occupancy: number}>} input.slots
 *   horários existentes na janela (ocupação já sem as faltas)
 * @param {Set<string>} input.studentBusy chaves slotKey em que o próprio aluno já tem atendimento
 */
export function buildRescheduleSuggestions({ appointmentId, today, capacity, absence, slots, studentBusy }) {
  const dates = agendaDates(today);
  const inWindow = slots.filter((s) => dates.includes(s.date));
  const absenceKey = slotKey(absence.date, absence.start_time);
  const regular = minutesOf(absence.start_time);

  const candidates = inWindow.filter((s) => {
    const key = slotKey(s.date, s.start_time);
    return key !== absenceKey && s.occupancy < capacity && !studentBusy.has(key);
  });

  // Primeiro o mesmo horário regular do aluno em outro dia; depois o horário mais próximo dele.
  const sameTime = candidates
    .filter((s) => s.start_time === absence.start_time && s.date !== absence.date)
    .sort((a, b) => a.date.localeCompare(b.date));
  const nearest = candidates
    .filter((s) => !sameTime.includes(s))
    .sort((a, b) => Math.abs(minutesOf(a.start_time) - regular) - Math.abs(minutesOf(b.start_time) - regular)
      || a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time));

  const picked = [
    ...sameTime.map((s) => ({ ...s, reason: SUGGESTION_REASON.SAME_TIME })),
    ...nearest.map((s) => ({ ...s, reason: SUGGESTION_REASON.NEAREST })),
  ].slice(0, SUGGESTION_LIMIT);

  const suggestions = picked.map((s) => ({
    date: s.date,
    start_time: s.start_time,
    duration_min: s.duration_min,
    occupancy: s.occupancy,
    capacity,
    reason: s.reason,
  }));

  const days = dates.map((date) => ({
    date,
    slots: inWindow
      .filter((s) => s.date === date)
      .sort((a, b) => a.start_time.localeCompare(b.start_time))
      .map((s) => ({
        start_time: s.start_time,
        end_time: endTime(s.start_time, s.duration_min),
        occupancy: s.occupancy,
        capacity,
        status: slotStatus(s.occupancy, capacity),
      })),
  }));

  return { appointment_id: appointmentId, suggestions, days };
}
