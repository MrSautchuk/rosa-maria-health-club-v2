import { describe, it, expect } from 'vitest';
import { selectCurrentSlot, capacityCheck, findStudentConflicts, groupIntoSlots } from '../shared/domain/schedule.js';
import { buildReschedule, canReschedule, canChangeAttendance, countsTowardCapacity, summarizeAttendance } from '../shared/domain/attendance.js';
import { blockStructureChanged, copyName, duplicateBlock, makeExecutionSnapshot, validateBlock } from '../shared/domain/blocks.js';
import {
  variation,
  evolutionSummary,
  compareAssessments,
  computeAssessmentReminder,
  validateAssessmentReminder,
  parseLoadKg,
  summarizeLoadProgression,
  buildWhatsAppProgressSummary,
} from '../shared/domain/evolution.js';
import { parseTime, formatTime, isValidTime, isValidDate, weekdayOf } from '../shared/domain/time.js';
import { validateAssessment } from '../shared/domain/validation.js';
import {
  addMonthsISO,
  computeAnamnesisRenewal,
  normalizeAnamnesis,
  normalizeAnamnesisSchema,
  parqPositiveCount,
  hasParqAlert,
  validateAnamnesis,
  validateRestriction,
  validateAnamnesisSchema,
  validatePublicAnamnesisSubmission,
  buildWhatsAppAnamnesisUrl,
  findRestrictionConflicts,
} from '../shared/domain/health.js';

const slots = [
  { start_time: '06:00', duration_min: 60 },
  { start_time: '07:30', duration_min: 60 },
  { start_time: '08:30', duration_min: 60 },
  { start_time: '18:00', duration_min: 60 },
];

describe('tempo', () => {
  it('converte horários quebrados', () => {
    expect(parseTime('07:30')).toBe(450);
    expect(formatTime(510)).toBe('08:30');
    expect(isValidTime('7:30')).toBe(false);
    expect(isValidTime('24:00')).toBe(false);
    expect(isValidDate('2026-02-30')).toBe(false);
    expect(weekdayOf('2026-11-28')).toBe(6); // sábado
  });
});

describe('seleção do horário atual (celular)', () => {
  it('seleciona o horário que começa exatamente agora', () => {
    expect(selectCurrentSlot(slots, parseTime('07:30'))).toEqual({ index: 1, reason: 'exato' });
  });
  it('seleciona o horário em andamento quando não há exato', () => {
    expect(selectCurrentSlot(slots, parseTime('07:45'))).toEqual({ index: 1, reason: 'em-andamento' });
  });
  it('com horários sobrepostos, prefere o que começou por último', () => {
    const s = [{ start_time: '07:00', duration_min: 90 }, { start_time: '07:30', duration_min: 60 }];
    expect(selectCurrentSlot(s, parseTime('07:40')).index).toBe(1);
  });
  it('sem atendimento em andamento, seleciona o próximo horário', () => {
    expect(selectCurrentSlot(slots, parseTime('12:00'))).toEqual({ index: 3, reason: 'proximo' });
    expect(selectCurrentSlot(slots, parseTime('05:10'))).toEqual({ index: 0, reason: 'proximo' });
  });
  it('sem próximo horário, devolve estado vazio', () => {
    expect(selectCurrentSlot(slots, parseTime('19:30'))).toEqual({ index: -1, reason: 'nenhum' });
    expect(selectCurrentSlot([], 600).index).toBe(-1);
  });
  it('agrupa atendimentos por horário em ordem cronológica', () => {
    const g = groupIntoSlots([{ start_time: '18:00' }, { start_time: '07:30' }, { start_time: '07:30' }]);
    expect(g.map((s) => [s.start_time, s.items.length])).toEqual([['07:30', 2], ['18:00', 1]]);
  });
});

describe('capacidade por horário', () => {
  it('permite até o limite e avisa no 5º aluno', () => {
    expect(capacityCheck(3, 4).exceeds).toBe(false);
    const c = capacityCheck(4, 4);
    expect(c.exceeds).toBe(true);
    expect(c.message).toMatch(/5º/);
  });
  it('respeita limite configurado', () => {
    expect(capacityCheck(4, 6).exceeds).toBe(false);
  });
  it('falta libera a vaga', () => {
    expect(countsTowardCapacity({ attendance: 'falta' })).toBe(false);
    expect(countsTowardCapacity({ attendance: 'pendente' })).toBe(true);
  });
  it('detecta conflito do mesmo aluno em horários sobrepostos', () => {
    const existing = [{ id: 1, student_id: 7, weekday: 1, start_time: '07:00', duration_min: 60 }];
    expect(findStudentConflicts(existing, { student_id: 7, weekday: 1, start_time: '07:30', duration_min: 60 })).toHaveLength(1);
    expect(findStudentConflicts(existing, { student_id: 7, weekday: 1, start_time: '08:00', duration_min: 60 })).toHaveLength(0);
    expect(findStudentConflicts(existing, { student_id: 8, weekday: 1, start_time: '07:00', duration_min: 60 })).toHaveLength(0);
  });
});

describe('remarcação', () => {
  const original = { id: 10, student_id: 3, date: '2026-11-24', start_time: '07:30', attendance: 'falta' };
  it('cria novo registro sem alterar o original e mantém o vínculo', () => {
    const copy = { ...original };
    const r = buildReschedule(original, [5, 6], { date: '2026-11-26', start_time: '08:30', duration_min: 60 });
    expect(r).toMatchObject({ kind: 'remarcacao', origin_appointment_id: 10, attendance: 'pendente', student_id: 3, block_ids: [5, 6] });
    expect(original).toEqual(copy);
  });
  it('só remarca faltas, e apenas uma vez', () => {
    expect(canReschedule({ attendance: 'presente' }, false).ok).toBe(false);
    expect(canReschedule(original, true).ok).toBe(false);
    expect(canReschedule(original, false).ok).toBe(true);
  });
  it('não permite apagar a falta que já foi remarcada', () => {
    expect(canChangeAttendance(original, 'presente', true).ok).toBe(false);
    expect(canChangeAttendance(original, 'presente', false).ok).toBe(true);
  });
  it('resume frequência com faltas e remarcações', () => {
    const s = summarizeAttendance([
      { attendance: 'presente', kind: 'regular' }, { attendance: 'falta', kind: 'regular' },
      { attendance: 'presente', kind: 'remarcacao' },
    ]);
    expect(s).toMatchObject({ total: 3, presente: 2, falta: 1, remarcacoes: 1 });
  });
});

describe('blocos', () => {
  const block = {
    id: 1, name: 'Treino superior A', notes: '',
    items: [{ exercise_id: 1, exercise_name: 'Supino', sets: 3, reps: '12', load: '20 kg', rest: '60 s', notes: '' }],
  };
  it('detecta alteração de parâmetros e de ordem', () => {
    expect(blockStructureChanged(block, block)).toBe(false);
    expect(blockStructureChanged(block, { items: [{ ...block.items[0], load: '22 kg' }] })).toBe(true);
  });
  it('gera nome de cópia sem colisão', () => {
    expect(copyName('Treino A', [])).toBe('Treino A (cópia)');
    expect(copyName('Treino A (cópia)', ['Treino A (cópia)'])).toBe('Treino A (cópia 2)');
  });
  it('duplica mantendo os parâmetros e a origem', () => {
    const d = duplicateBlock(block, 'Novo');
    expect(d).toMatchObject({ name: 'Novo', source_block_id: 1 });
    expect(d.items[0]).toMatchObject({ sets: 3, load: '20 kg' });
  });
  it('snapshot é independente do bloco original', () => {
    const snap = makeExecutionSnapshot(block);
    block.items[0].load = '30 kg';
    expect(snap.items[0].load).toBe('20 kg');
  });
  it('valida séries e repetições', () => {
    const e = validateBlock({ name: '', items: [{ exercise_id: 1, sets: 0, reps: '' }] });
    expect(Object.keys(e)).toEqual(expect.arrayContaining(['name', 'items.0.sets', 'items.0.reps']));
  });
});

describe('evolução', () => {
  it('calcula variação absoluta e percentual', () => {
    expect(variation(68.4, 66.2)).toEqual({ absolute: -2.2, percent: -3.2 });
    expect(variation(0, 5).percent).toBeNull();
    expect(variation(null, 5)).toBeNull();
  });
  it('resume entre a primeira e a última avaliação, ignorando ausências', () => {
    const types = [{ id: 1, name: 'Peso' }, { id: 2, name: 'Braço' }];
    const list = [
      { date: '2026-09-01', values: { 1: 70, 2: 30 } },
      { date: '2026-10-01', values: { 1: 69 } },
      { date: '2026-11-01', values: { 1: 68, 2: 31 } },
    ];
    const [peso, braco] = evolutionSummary(list, types);
    expect(peso.points).toHaveLength(3);
    expect(peso.variation.absolute).toBe(-2);
    expect(braco.points).toHaveLength(2);
    expect(braco.variation.absolute).toBe(1);
    expect(compareAssessments(list[0], list[1], types)[1].variation).toBeNull();
  });
  it('exige pelo menos uma medida válida', () => {
    expect(validateAssessment({ date: '2026-11-01', values: {} }).values).toBeDefined();
    expect(validateAssessment({ date: '2026-11-01', values: { 1: '66,5' } })).toEqual({});
  });
});

describe('saúde, PAR-Q e restrições', () => {
  it('normaliza anamnese, conta positivos do PAR-Q e avalia alerta sem liberação', () => {
    const empty = normalizeAnamnesis(undefined);
    expect(parqPositiveCount(empty)).toBe(0);
    expect(hasParqAlert(empty)).toBe(false);

    const pendingClearance = normalizeAnamnesis({ parq: { bone_joint: true, heart: true }, medical_clearance: false });
    expect(parqPositiveCount(pendingClearance)).toBe(2);
    expect(hasParqAlert(pendingClearance)).toBe(true);

    const cleared = normalizeAnamnesis({ parq: { bone_joint: true }, medical_clearance: true });
    expect(parqPositiveCount(cleared)).toBe(1);
    expect(hasParqAlert(cleared)).toBe(false);
  });

  it('valida campos da restrição e detecta conflitos ativos por exercício', () => {
    expect(Object.keys(validateRestriction({ title: 'A', severity: 'x' }))).toEqual(['title', 'severity']);
    expect(validateRestriction({ title: 'Joelho direito', severity: 'atencao', contraindicated_exercise_ids: [1, 2] })).toEqual({});

    const restrictions = [
      { id: 1, title: 'Joelho', region: 'Joelho', severity: 'alta', active: true, contraindicated_exercise_ids: [10, 20] },
      { id: 2, title: 'Ombro antigo', region: 'Ombro', severity: 'atencao', active: false, contraindicated_exercise_ids: [30] },
    ];
    const items = [
      { exercise_id: 10, exercise_name: 'Agachamento livre' },
      { exercise_id: 30, exercise_name: 'Desenvolvimento' },
      { exercise_id: 40, exercise_name: 'Prancha' },
    ];
    expect(findRestrictionConflicts(restrictions, items)).toEqual([
      {
        restriction_id: 1,
        title: 'Joelho',
        region: 'Joelho',
        severity: 'alta',
        exercise_id: 10,
        exercise_name: 'Agachamento livre',
      },
    ]);
  });

  it('normaliza e valida esquema configurável, envio público e link WhatsApp', () => {
    const schema = normalizeAnamnesisSchema(null);
    expect(schema.include_parq).toBe(true);
    expect(schema.fields.length).toBeGreaterThanOrEqual(10);
    expect(validateAnamnesisSchema(schema)).toEqual({});

    const badSelect = {
      include_parq: true,
      fields: [{ key: 'nivel', label: 'Nível', section: 'Personalizados', type: 'select', options: ['Só um'], active: true }],
    };
    expect(validateAnamnesisSchema(badSelect)['fields.0.options']).toBeDefined();

    const customSchema = normalizeAnamnesisSchema({
      include_parq: true,
      fields: [
        { key: 'birth_date', label: 'Nascimento', section: 'Dados pessoais', type: 'date', required: true, active: true },
        { key: 'custom_pilates', label: 'Já praticou pilates?', section: 'Personalizados', type: 'yes_no', required: true, active: true },
        { key: 'inactive_field', label: 'Inativo', section: 'Personalizados', type: 'text', required: true, active: false },
      ],
    });
    const missing = validatePublicAnamnesisSubmission(customSchema, { answers: {}, declaration_accepted: false });
    expect(Object.keys(missing)).toEqual(expect.arrayContaining(['declaration_accepted', 'answers.birth_date', 'answers.custom_pilates']));
    expect(missing['answers.inactive_field']).toBeUndefined();

    const valid = validatePublicAnamnesisSubmission(customSchema, {
      answers: { birth_date: '1992-05-14', custom_pilates: false },
      declaration_accepted: true,
    });
    expect(valid).toEqual({});

    expect(buildWhatsAppAnamnesisUrl('(11) 98765-4321', 'Ana Beatriz Moura', 'https://app.test/anamnese/abc'))
      .toMatch(/^https:\/\/wa\.me\/5511987654321\?text=/);
    expect(buildWhatsAppAnamnesisUrl('', 'Carla Nogueira', 'https://app.test/anamnese/xyz'))
      .toMatch(/^https:\/\/wa\.me\/\?text=/);
  });

  it('calcula validade e renovação da anamnese (6 meses padrão, data personalizada e sem renovação)', () => {
    expect(addMonthsISO('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsISO('2026-03-10', 6)).toBe('2026-09-10');

    expect(computeAnamnesisRenewal({ parq_date: '2026-03-10' }, { today: '2026-08-01', defaultMonths: 6 })).toEqual({
      mode: 'auto',
      status: 'valid',
      due_date: '2026-09-10',
      days_remaining: 40,
    });

    expect(computeAnamnesisRenewal({ parq_date: '2026-03-10' }, { today: '2026-09-01', defaultMonths: 6 })).toEqual({
      mode: 'auto',
      status: 'due_soon',
      due_date: '2026-09-10',
      days_remaining: 9,
    });

    expect(computeAnamnesisRenewal({ parq_date: '2026-03-10' }, { today: '2026-09-20', defaultMonths: 6 })).toEqual({
      mode: 'auto',
      status: 'expired',
      due_date: '2026-09-10',
      days_remaining: -10,
    });

    expect(computeAnamnesisRenewal({ parq_date: '2026-03-10' }, { today: '2026-09-20', defaultMonths: 0 }).status).toBe('none');
    expect(computeAnamnesisRenewal({ parq_date: '2026-03-10', renewal_mode: 'none' }, { today: '2026-09-20', defaultMonths: 6 }).status).toBe('none');

    expect(computeAnamnesisRenewal(
      { renewal_mode: 'custom', renewal_date: '2026-10-15' },
      { today: '2026-10-10', defaultMonths: 0 },
    )).toEqual({
      mode: 'custom',
      status: 'due_soon',
      due_date: '2026-10-15',
      days_remaining: 5,
    });

    expect(validateAnamnesis({ renewal_mode: 'custom', renewal_date: '' }).renewal_date).toBeDefined();
    expect(validateAnamnesis({ renewal_mode: 'none', renewal_date: '' })).toEqual({});
  });

  it('calcula periodicidade e lembrete de avaliação física (60 dias padrão, personalizada e sem lembrete)', () => {
    expect(computeAssessmentReminder(null, '2026-06-01', { today: '2026-07-01', defaultDays: 60 })).toEqual({
      mode: 'auto',
      status: 'ok',
      due_date: '2026-07-31',
      days_remaining: 30,
      last_date: '2026-06-01',
    });

    expect(computeAssessmentReminder(null, '2026-06-01', { today: '2026-07-26', defaultDays: 60 })).toEqual({
      mode: 'auto',
      status: 'due_soon',
      due_date: '2026-07-31',
      days_remaining: 5,
      last_date: '2026-06-01',
    });

    expect(computeAssessmentReminder(null, '2026-06-01', { today: '2026-08-05', defaultDays: 60 })).toEqual({
      mode: 'auto',
      status: 'overdue',
      due_date: '2026-07-31',
      days_remaining: -5,
      last_date: '2026-06-01',
    });

    expect(computeAssessmentReminder(null, null, { today: '2026-08-05', defaultDays: 60 }).status).toBe('none');
    expect(computeAssessmentReminder(null, '2026-06-01', { today: '2026-08-05', defaultDays: 0 }).status).toBe('none');
    expect(computeAssessmentReminder({ mode: 'none' }, '2026-06-01', { today: '2026-08-05', defaultDays: 60 }).status).toBe('none');

    expect(computeAssessmentReminder(
      { mode: 'custom', date: '2026-08-10' },
      '2026-06-01',
      { today: '2026-08-06', defaultDays: 0 },
    )).toEqual({
      mode: 'custom',
      status: 'due_soon',
      due_date: '2026-08-10',
      days_remaining: 4,
      last_date: '2026-06-01',
    });

    expect(validateAssessmentReminder({ mode: 'custom', date: '' }).date).toBeDefined();
    expect(validateAssessmentReminder({ mode: 'none', date: '' })).toEqual({});
  });

  it('calcula progressão de cargas e monta resumo de evolução para WhatsApp', () => {
    expect(parseLoadKg('24 kg')).toBe(24);
    expect(parseLoadKg('12,5kg')).toBe(12.5);
    expect(parseLoadKg('Peso corporal')).toBeNull();

    const prog = summarizeLoadProgression([
      { exercise_id: 1, exercise_name: 'Supino reto', category: 'Peito', date: '2026-06-01', sets: 3, reps: '10', load: '20 kg' },
      { exercise_id: 1, exercise_name: 'Supino reto', category: 'Peito', date: '2026-06-15', sets: 4, reps: '10', load: '26 kg' },
      { exercise_id: 2, exercise_name: 'Prancha', category: 'Core', date: '2026-06-01', sets: 3, reps: '40 s', load: '' },
    ]);
    expect(prog).toHaveLength(2);
    expect(prog[0]).toMatchObject({
      exercise_id: 1,
      sessions: 2,
      best_load: 26,
      variation: { absolute: 6, percent: 30 },
    });

    const wa = buildWhatsAppProgressSummary({
      studentName: 'Ana Beatriz',
      phone: '(11) 98765-4321',
      attendance30d: 8,
      loadProgression: prog,
      assessmentsSummary: [
        { type: { name: 'Peso', unit: 'kg' }, first: { value: 68, date: '2026-05-01' }, last: { value: 65.5, date: '2026-06-15' } },
      ],
    });
    expect(wa.text).toContain('Olá, Ana!');
    expect(wa.text).toContain('8 treino(s)');
    expect(wa.text).toContain('Supino reto: 20 kg → 26 kg');
    expect(wa.text).toContain('Peso: 68 kg → 65,5 kg');
    expect(wa.whatsappUrl).toMatch(/^https:\/\/wa\.me\/5511987654321\?text=/);
  });
});
