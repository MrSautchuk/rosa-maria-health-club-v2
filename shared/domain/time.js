// Utilitários de data e hora. Datas são strings ISO locais "AAAA-MM-DD";
// horários são strings "HH:MM" (24 h). Nada aqui depende de fuso fixo:
// tudo usa o relógio local do dispositivo.

export const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const WEEKDAYS_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
/** Ordem de exibição da semana de trabalho (segunda primeiro). */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidTime(value) {
  return typeof value === 'string' && TIME_RE.test(value);
}

/** "07:30" -> 450 */
export function parseTime(value) {
  const m = TIME_RE.exec(value ?? '');
  if (!m) throw new Error(`Horário inválido: ${value}`);
  return Number(m[1]) * 60 + Number(m[2]);
}

/** 450 -> "07:30" */
export function formatTime(minutes) {
  const h = Math.floor(minutes / 60) % 24;
  const m = minutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function minutesOfDay(date = new Date()) {
  return date.getHours() * 60 + date.getMinutes();
}

export function isValidDate(value) {
  if (typeof value !== 'string' || !DATE_RE.test(value)) return false;
  const d = parseISODate(value);
  return toISODate(d) === value;
}

export function toISODate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODate(value) {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0); // meio-dia evita problemas de horário de verão
}

export function addDays(iso, n) {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function weekdayOf(iso) {
  return parseISODate(iso).getDay();
}

/** "2026-11-28" -> "28/11/2026" */
export function formatDateBR(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** "2026-11-28" -> "Sábado, 28/11" */
export function formatDateLong(iso) {
  return `${WEEKDAYS[weekdayOf(iso)]}, ${formatDateBR(iso).slice(0, 5)}`;
}

/** ISO date-time (UTC) -> "28/11/2026 às 07:42" no horário local */
export function formatDateTimeBR(isoDateTime) {
  if (!isoDateTime) return '';
  const d = new Date(isoDateTime);
  return `${formatDateBR(toISODate(d))} às ${formatTime(minutesOfDay(d))}`;
}

export function compareTime(a, b) {
  return parseTime(a) - parseTime(b);
}
