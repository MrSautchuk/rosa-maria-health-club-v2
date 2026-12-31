// Aniversariantes (controle de aniversário da Rosa, decisão de 31/12/2026). Função pura, sem banco:
// recebe os alunos e a data de hoje ('AAAA-MM-DD') e devolve quem faz aniversário hoje e nos próximos 7 dias.
import { isValidDate } from './time.js';

// Janela do "próximos dias": de amanhã até daqui a 7 dias (hoje fica em "today").
export const UPCOMING_DAYS = 7;

const DAY_MS = 24 * 60 * 60 * 1000;

const isLeapYear = (year) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

// Data do aniversário num ano. 29/02 em ano que não é bissexto conta como 28/02.
function occurrenceIn(year, birthDate) {
  const month = birthDate.slice(5, 7);
  const day = birthDate.slice(8, 10);
  if (month === '02' && day === '29' && !isLeapYear(year)) return `${year}-02-28`;
  return `${year}-${month}-${day}`;
}

// Dias entre duas datas ISO. Usa UTC de propósito: assim o fuso e o horário de verão não mudam a conta.
function daysBetween(fromIso, toIso) {
  const [y1, m1, d1] = fromIso.split('-').map(Number);
  const [y2, m2, d2] = toIso.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / DAY_MS);
}

/**
 * Próximo aniversário a partir de hoje (hoje conta). Se o deste ano já passou, vale o do ano que vem.
 * @returns {{ days_until: number, age: number }} age é a idade que a pessoa FAZ nesse aniversário.
 */
export function nextBirthday(birthDate, today) {
  const year = Number(today.slice(0, 4));
  let occurrence = occurrenceIn(year, birthDate);
  if (occurrence < today) occurrence = occurrenceIn(year + 1, birthDate);
  const occurrenceYear = Number(occurrence.slice(0, 4));
  return {
    days_until: daysBetween(today, occurrence),
    age: occurrenceYear - Number(birthDate.slice(0, 4)),
  };
}

// Só entra quem tem data de nascimento real e já nasceu (uma data futura não deve aparecer).
const hasUsableBirthDate = (student, today) =>
  typeof student.birth_date === 'string' && isValidDate(student.birth_date) && student.birth_date <= today;

const toItem = (student, today) => {
  const { days_until: daysUntil, age } = nextBirthday(student.birth_date, today);
  return {
    id: student.id,
    name: student.name,
    birth_date: student.birth_date,
    age,
    phone: student.phone ?? '',
    days_until: daysUntil,
  };
};

/**
 * Aniversariantes de hoje e dos próximos 7 dias. Cada lista vai por proximidade e, empatando, por nome.
 * @param {{ id: number, name: string, phone?: string, birth_date: string | null }[]} students só alunos ativos
 * @param {string} today 'AAAA-MM-DD'
 * @returns {{ today: object[], upcoming: object[] }}
 */
export function birthdaysReport(students, today) {
  const items = students
    .filter((student) => hasUsableBirthDate(student, today))
    .map((student) => toItem(student, today))
    .filter((item) => item.days_until <= UPCOMING_DAYS)
    .sort((a, b) => a.days_until - b.days_until || a.name.localeCompare(b.name, 'pt-BR'));
  return {
    today: items.filter((item) => item.days_until === 0),
    upcoming: items.filter((item) => item.days_until > 0),
  };
}
