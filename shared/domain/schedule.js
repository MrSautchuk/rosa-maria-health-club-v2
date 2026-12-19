// Regras de agenda: capacidade por horário, conflitos e seleção do horário atual.
import { parseTime, formatTime } from './time.js';

/** Valores padrão. A capacidade real vem das configurações (editável pela personal). */
export const DEFAULT_CAPACITY = 4;
export const DEFAULT_DURATION = 60;
/** Atalhos oferecidos na interface; qualquer horário HH:MM é aceito. */
export const COMMON_TIMES = [
  '05:00', '06:00', '07:00', '07:30', '08:00', '08:30', '09:00', '10:00',
  '11:00', '12:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00', '20:00',
];

export function intervalsOverlap(aStart, aDuration, bStart, bDuration) {
  const a0 = parseTime(aStart);
  const b0 = parseTime(bStart);
  return a0 < b0 + bDuration && b0 < a0 + aDuration;
}

/**
 * Agrupa atendimentos (ou programações) em horários pelo horário de início,
 * em ordem cronológica.
 * @param {Array<{start_time:string, duration_min?:number}>} items
 */
export function groupIntoSlots(items) {
  const map = new Map();
  for (const item of items) {
    const key = item.start_time;
    if (!map.has(key)) map.set(key, { start_time: key, duration_min: 0, items: [] });
    const slot = map.get(key);
    slot.items.push(item);
    slot.duration_min = Math.max(slot.duration_min, item.duration_min ?? DEFAULT_DURATION);
  }
  return [...map.values()].sort((a, b) => parseTime(a.start_time) - parseTime(b.start_time));
}

/**
 * Escolhe o horário a exibir ao abrir a agenda no celular.
 * 1. horário que começa exatamente agora;
 * 2. horário em andamento (contém o momento atual) — o que começou por último;
 * 3. próximo horário futuro do dia;
 * 4. nenhum (estado vazio, a personal pode navegar livremente).
 * @param {Array<{start_time:string, duration_min:number}>} slots ordenados
 * @param {number} nowMinutes minutos desde 00:00 no relógio local
 * @returns {{index:number, reason:'exato'|'em-andamento'|'proximo'|'nenhum'}}
 */
export function selectCurrentSlot(slots, nowMinutes) {
  const exact = slots.findIndex((s) => parseTime(s.start_time) === nowMinutes);
  if (exact !== -1) return { index: exact, reason: 'exato' };

  let running = -1;
  slots.forEach((s, i) => {
    const start = parseTime(s.start_time);
    const end = start + (s.duration_min || DEFAULT_DURATION);
    if (start <= nowMinutes && nowMinutes < end) running = i; // mantém o último que começou
  });
  if (running !== -1) return { index: running, reason: 'em-andamento' };

  const next = slots.findIndex((s) => parseTime(s.start_time) > nowMinutes);
  if (next !== -1) return { index: next, reason: 'proximo' };

  return { index: -1, reason: 'nenhum' };
}

/**
 * Situação de capacidade ao inserir mais um aluno num horário.
 * @param {number} currentCount alunos que já ocupam o horário
 * @param {number} capacity limite configurado
 */
export function capacityCheck(currentCount, capacity = DEFAULT_CAPACITY) {
  const after = currentCount + 1;
  return {
    count: currentCount,
    capacity,
    after,
    exceeds: after > capacity,
    message: after > capacity
      ? `O horário já tem ${currentCount} aluno${currentCount === 1 ? '' : 's'} e o limite é ${capacity}. Este seria o ${after}º.`
      : null,
  };
}

/**
 * Programações do mesmo aluno no mesmo dia da semana que se sobrepõem à candidata.
 * @param {Array} schedules programações ativas
 * @param {{id?:number, student_id:number, weekday:number, start_time:string, duration_min:number}} candidate
 */
export function findStudentConflicts(schedules, candidate) {
  return schedules.filter((s) =>
    s.id !== candidate.id &&
    s.student_id === candidate.student_id &&
    s.weekday === candidate.weekday &&
    intervalsOverlap(s.start_time, s.duration_min, candidate.start_time, candidate.duration_min));
}

/** Horário de término formatado, ex.: ("07:30", 60) -> "08:30" */
export function endTime(start, duration = DEFAULT_DURATION) {
  return formatTime(parseTime(start) + duration);
}
