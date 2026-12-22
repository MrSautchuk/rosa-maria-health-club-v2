// Avaliação física pelo celular (W09, CA-11.7): mensagens do formulário e o caminho de dados que o celular usa.
import { describe, it, expect, beforeEach } from 'vitest';
import { openDb } from '../server/db.js';
import { createStudent } from '../server/services/students.js';
import { createSchedule } from '../server/services/schedules.js';
import { ensureDay, getAppointment } from '../server/services/appointments.js';
import { createMeasurementType, createAssessment, listAssessments } from '../server/services/assessments.js';
import { toISODate, weekdayOf } from '../shared/domain/time.js';
import { mobileAssessmentMessage, mobileAssessmentError, MOBILE_ASSESSMENT_MESSAGES } from '../shared/domain/mobile-assessment.js';

const today = toISODate();

describe('mensagem do formulário no celular', () => {
  it('nada preenchido pede pelo menos uma medida (T-09.6)', () => {
    expect(mobileAssessmentError({ date: today, values: {} })).toBe('Preencha pelo menos uma medida.');
  });

  it('número inválido pede só números com vírgula (T-09.7)', () => {
    expect(mobileAssessmentError({ date: today, values: { 1: 'abc' } })).toBe(MOBILE_ASSESSMENT_MESSAGES.invalid);
    expect(mobileAssessmentError({ date: today, values: { 1: '0' } })).toBe(MOBILE_ASSESSMENT_MESSAGES.invalid);
  });

  it('data inválida mostra o aviso da data', () => {
    expect(mobileAssessmentError({ date: '', values: { 1: '64,5' } })).toBe('Informe a data da avaliação.');
  });

  it('dados corretos, com vírgula decimal, não geram aviso', () => {
    expect(mobileAssessmentError({ date: today, values: { 1: '64,5' } })).toBeNull();
    expect(mobileAssessmentMessage({})).toBeNull();
  });

  it('prioriza a data, depois a ausência de medidas e por último o número inválido', () => {
    expect(mobileAssessmentMessage({ date: 'Informe a data da avaliação.', values: 'x', 'values.1': 'y' })).toBe('Informe a data da avaliação.');
    expect(mobileAssessmentMessage({ values: 'x', 'values.1': 'y' })).toBe(MOBILE_ASSESSMENT_MESSAGES.empty);
  });
});

describe('lançamento pelo celular', () => {
  let db;
  beforeEach(() => { db = openDb(':memory:'); });

  it('o atendimento informa o aluno para o botão "Lançar avaliação"', () => {
    const student = createStudent(db, { name: 'Ana Souza' });
    createSchedule(db, { student_id: student.id, weekday: weekdayOf(today), start_time: '07:30', duration_min: 60, block_ids: [] });
    ensureDay(db, today);
    const appt = db.prepare('SELECT id FROM appointments WHERE student_id = ?').get(student.id);
    expect(getAppointment(db, appt.id).student_id).toBe(student.id);
  });

  it('valores digitados com vírgula são gravados como número e aparecem para o computador', () => {
    const student = createStudent(db, { name: 'Ana Souza' });
    const peso = createMeasurementType(db, { name: 'Peso', unit: 'kg' });
    const coxa = createMeasurementType(db, { name: 'Coxa', unit: 'cm' });
    createAssessment(db, student.id, { date: today, notes: '', values: { [peso.id]: '64,5', [coxa.id]: '' } });
    const [saved] = listAssessments(db, student.id);
    expect(saved.values[peso.id]).toBe(64.5);
    expect(saved.values[coxa.id]).toBeUndefined();
  });

  it('rejeita o envio com número inválido, com erro de validação (422)', () => {
    const student = createStudent(db, { name: 'Ana Souza' });
    const peso = createMeasurementType(db, { name: 'Peso', unit: 'kg' });
    expect(() => createAssessment(db, student.id, { date: today, notes: '', values: { [peso.id]: 'abc' } }))
      .toThrow();
    expect(listAssessments(db, student.id)).toHaveLength(0);
  });
});
