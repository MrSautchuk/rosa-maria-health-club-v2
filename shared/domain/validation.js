// Validações compartilhadas entre interface e servidor.
// Cada função devolve um objeto { campo: mensagem }; vazio = válido.
import { isValidTime, isValidDate } from './time.js';

const text = (v) => String(v ?? '').trim();

export function validateStudent(data) {
  const e = {};
  if (!text(data.name)) e.name = 'Informe o nome completo.';
  else if (text(data.name).length > 120) e.name = 'Use no máximo 120 caracteres.';
  const phone = text(data.phone);
  if (phone && !/^[\d\s()+-]{8,20}$/.test(phone)) e.phone = 'Telefone inválido. Ex.: (11) 98765-4321';
  if (text(data.notes).length > 2000) e.notes = 'Use no máximo 2000 caracteres.';
  return e;
}

export function validateExercise(data) {
  const e = {};
  if (!text(data.name)) e.name = 'Informe o nome do exercício.';
  else if (text(data.name).length > 120) e.name = 'Use no máximo 120 caracteres.';
  return e;
}

export function validateScheduleEntry(data) {
  const e = {};
  if (!data.student_id) e.student_id = 'Escolha o aluno.';
  if (!Number.isInteger(Number(data.weekday)) || data.weekday < 0 || data.weekday > 6) e.weekday = 'Escolha o dia da semana.';
  if (!isValidTime(data.start_time)) e.start_time = 'Horário inválido. Use HH:MM, ex.: 07:30.';
  const d = Number(data.duration_min);
  if (!Number.isInteger(d) || d < 10 || d > 240) e.duration_min = 'Duração entre 10 e 240 minutos.';
  return e;
}

export function validateRescheduleTarget(data) {
  const e = {};
  if (!isValidDate(data.date)) e.date = 'Escolha uma data válida.';
  if (!isValidTime(data.start_time)) e.start_time = 'Horário inválido. Use HH:MM.';
  const d = Number(data.duration_min);
  if (!Number.isInteger(d) || d < 10 || d > 240) e.duration_min = 'Duração entre 10 e 240 minutos.';
  return e;
}

export function validateMeasurementType(data) {
  const e = {};
  if (!text(data.name)) e.name = 'Informe o nome da medida.';
  if (!text(data.unit)) e.unit = 'Informe a unidade (ex.: kg, cm).';
  else if (text(data.unit).length > 10) e.unit = 'Unidade curta, até 10 caracteres.';
  return e;
}

export function validateAssessment(data) {
  const e = {};
  if (!isValidDate(data.date)) e.date = 'Informe a data da avaliação.';
  const values = data.values ?? {};
  const filled = Object.entries(values).filter(([, v]) => v !== '' && v != null);
  if (filled.length === 0) e.values = 'Preencha pelo menos uma medida.';
  for (const [id, v] of filled) {
    const n = Number(String(v).replace(',', '.'));
    if (!Number.isFinite(n) || n <= 0 || n > 1000) e[`values.${id}`] = 'Valor inválido.';
  }
  return e;
}

export function validateCapacity(value) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 30 ? {} : { capacity: 'Informe um número inteiro entre 1 e 30.' };
}

export const hasErrors = (errors) => Object.keys(errors).length > 0;
