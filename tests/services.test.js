// Testes de integração das regras no servidor, com banco em memória.
import { describe, it, expect, beforeEach } from 'vitest';
import os from 'node:os';
import path from 'node:path';
import { openDb, setSetting } from '../server/db.js';
import { dashboard } from '../server/services/dashboard.js';
import { createStudent, updateStudent, saveAssessmentReminder } from '../server/services/students.js';
import { createExercise } from '../server/services/exercises.js';
import { createBlock, updateBlock, saveBlockAsCopy, duplicateBlockById, getBlock } from '../server/services/blocks.js';
import { createSchedule } from '../server/services/schedules.js';
import {
  getDay, setAttendance, rescheduleAppointment, markExecution, revertExecution, toggleExecutionItem, adjustExecutionItem, getAppointmentView, saveSessionFeedback, studentLoadProgression,
} from '../server/services/appointments.js';
import { createMeasurementType, createAssessment, listAssessments } from '../server/services/assessments.js';
import {
  saveAnamnesis,
  createRestriction,
  updateRestriction,
  deleteRestriction,
  listStudentRestrictions,
  getAnamnesisSchema,
  saveAnamnesisSchema,
  resetAnamnesisSchema,
  createAnamnesisInvite,
  latestAnamnesisInvite,
  getPublicAnamnesis,
  submitPublicAnamnesis,
} from '../server/services/health.js';
import { studentOverview, listStudents } from '../server/services/students.js';
import { seedDemo } from '../server/seed.js';
import { toISODate, addDays, weekdayOf } from '../shared/domain/time.js';

let db;
let ex1;
let ex2;
const today = toISODate();
const wd = weekdayOf(today);

function setup() {
  db = openDb(':memory:');
  ex1 = createExercise(db, { name: 'Supino reto' });
  ex2 = createExercise(db, { name: 'Puxada frontal' });
}
const blockData = (load = '20 kg') => ({
  name: 'Treino superior A',
  items: [
    { exercise_id: ex1.id, sets: 3, reps: '12', load },
    { exercise_id: ex2.id, sets: 3, reps: '10', load: '30 kg' },
  ],
});
const student = (name) => createStudent(db, { name });
const errorOf = (fn) => { try { fn(); } catch (e) { return e; } throw new Error('esperava erro'); };

describe('capacidade na programação', () => {
  beforeEach(setup);
  it('avisa no 5º aluno e só aceita com confirmação explícita', () => {
    const b = createBlock(db, blockData());
    for (const n of ['A', 'B', 'C', 'D']) {
      createSchedule(db, { student_id: student(n).id, weekday: 1, start_time: '07:30', duration_min: 60, block_ids: [b.id] });
    }
    const quinto = student('E');
    const err = errorOf(() => createSchedule(db, { student_id: quinto.id, weekday: 1, start_time: '07:30', duration_min: 60, block_ids: [] }));
    expect(err.status).toBe(409);
    expect(err.extra.code).toBe('CAPACITY');
    const ok = createSchedule(db, { student_id: quinto.id, weekday: 1, start_time: '07:30', duration_min: 60, block_ids: [] }, { force: true });
    expect(ok.id).toBeTruthy();
  });
  it('aceita horários quebrados e personalizados', () => {
    const s = createSchedule(db, { student_id: student('A').id, weekday: 2, start_time: '08:45', duration_min: 50, block_ids: [] });
    expect(s.start_time).toBe('08:45');
  });
});

describe('presença, execução e remarcação', () => {
  let appt;
  let block;
  beforeEach(() => {
    setup();
    block = createBlock(db, blockData());
    const a = student('Ana');
    createSchedule(db, { student_id: a.id, weekday: wd, start_time: '07:30', duration_min: 60, block_ids: [block.id] });
    appt = getDay(db, today).slots[0].appointments[0];
  });

  it('presença e execução são independentes', () => {
    const afterExec = markExecution(db, appt.id, block.id);
    expect(afterExec.attendance).toBe('pendente');
    expect(afterExec.blocks[0].execution).toBeTruthy();
    const afterPresence = setAttendance(db, appt.id, 'presente');
    expect(afterPresence.blocks[0].execution).toBeTruthy();
    expect(afterPresence.attendance).toBe('presente');
  });

  it('desfazer execução preserva o registro com a data da reversão', () => {
    const v = markExecution(db, appt.id, block.id);
    const reverted = revertExecution(db, v.executions[0].id);
    expect(reverted.blocks[0].execution).toBeNull();
    expect(reverted.executions[0].reverted_at).toBeTruthy();
    const again = markExecution(db, appt.id, block.id);
    expect(again.executions).toHaveLength(2);
  });

  it('remarcação mantém o original com falta e cria registro vinculado', () => {
    expect(errorOf(() => rescheduleAppointment(db, appt.id, { date: addDays(today, 1), start_time: '09:00', duration_min: 60 })).status).toBe(409);
    setAttendance(db, appt.id, 'falta');
    const r = rescheduleAppointment(db, appt.id, { date: addDays(today, 1), start_time: '09:00', duration_min: 60 });
    expect(r.kind).toBe('remarcacao');
    expect(r.origin_appointment_id).toBe(appt.id);
    expect(r.blocks.map((b) => b.id)).toEqual([block.id]);
    const original = getAppointmentView(db, appt.id);
    expect(original.attendance).toBe('falta');
    expect(original.rescheduled_id).toBe(r.id);
    expect(getDay(db, today).slots[0].appointments).toHaveLength(1); // original continua na agenda
    // não pode remarcar duas vezes nem apagar a falta
    expect(errorOf(() => rescheduleAppointment(db, appt.id, { date: addDays(today, 2), start_time: '09:00', duration_min: 60 })).status).toBe(409);
    expect(errorOf(() => setAttendance(db, appt.id, 'presente')).status).toBe(409);
  });

  it('remarcação para horário lotado exige confirmação', () => {
    const target = addDays(today, 1);
    const twd = weekdayOf(target);
    for (const n of ['B', 'C', 'D', 'E']) {
      createSchedule(db, { student_id: student(n).id, weekday: twd, start_time: '10:00', duration_min: 60, block_ids: [] });
    }
    setAttendance(db, appt.id, 'falta');
    const err = errorOf(() => rescheduleAppointment(db, appt.id, { date: target, start_time: '10:00', duration_min: 60 }));
    expect(err.extra.code).toBe('CAPACITY');
    expect(rescheduleAppointment(db, appt.id, { date: target, start_time: '10:00', duration_min: 60 }, { force: true }).kind).toBe('remarcacao');
  });

  it('snapshot da execução não muda quando o bloco é alterado', () => {
    const v = markExecution(db, appt.id, block.id);
    updateBlock(db, block.id, blockData('25 kg'), { applyToAll: true });
    const after = getAppointmentView(db, v.id);
    expect(after.executions[0].snapshot.items[0].load).toBe('20 kg');
    expect(getBlock(db, block.id).items[0].load).toBe('25 kg');
  });

  it('inativar aluno encerra a programação mas mantém o histórico', () => {
    setAttendance(db, appt.id, 'presente');
    updateStudent(db, appt.student_id, { active: false });
    expect(getAppointmentView(db, appt.id).attendance).toBe('presente');
    expect(getDay(db, addDays(today, 7)).slots).toHaveLength(0);
  });

  it('checkbox individual marca/desmarca exercício e sincroniza execução do bloco', () => {
    const [item1, item2] = appt.blocks[0].items;
    const afterOne = toggleExecutionItem(db, appt.id, { blockId: block.id, itemId: item1.id, done: true });
    expect(afterOne.blocks[0].done_count).toBe(1);
    expect(afterOne.blocks[0].items.map((it) => it.done)).toEqual([true, false]);
    expect(afterOne.blocks[0].execution).toBeNull();

    const afterBoth = toggleExecutionItem(db, appt.id, { blockId: block.id, itemId: item2.id, done: true });
    expect(afterBoth.blocks[0].done_count).toBe(2);
    expect(afterBoth.blocks[0].items.every((it) => it.done)).toBe(true);
    expect(afterBoth.blocks[0].execution).toBeTruthy();
    expect(afterBoth.blocks[0].execution.snapshot.items).toHaveLength(2);

    const afterUncheck = toggleExecutionItem(db, appt.id, { blockId: block.id, itemId: item1.id, done: false });
    expect(afterUncheck.blocks[0].done_count).toBe(1);
    expect(afterUncheck.blocks[0].items.map((it) => it.done)).toEqual([false, true]);
    expect(afterUncheck.blocks[0].execution).toBeNull();
    expect(afterUncheck.executions[0].reverted_at).toBeTruthy();
  });

  it('recusa marcar atividade individual quando atendimento está com falta', () => {
    setAttendance(db, appt.id, 'falta');
    const item1 = appt.blocks[0].items[0];
    expect(errorOf(() => toggleExecutionItem(db, appt.id, { blockId: block.id, itemId: item1.id, done: true })).status).toBe(409);
  });

  it('desmarcar um exercício em bloco legado sem execution_items preserva os demais', () => {
    const snap = JSON.stringify({ block_id: block.id, block_name: block.name, items: appt.blocks[0].items });
    db.prepare('INSERT INTO executions (appointment_id, student_id, block_id, done_at, snapshot) VALUES (?, ?, ?, ?, ?)')
      .run(appt.id, appt.student_id, block.id, '2026-12-01T08:00:00.000Z', snap);
    const [item1] = appt.blocks[0].items;
    const afterUncheck = toggleExecutionItem(db, appt.id, { blockId: block.id, itemId: item1.id, done: false });
    expect(afterUncheck.blocks[0].execution).toBeNull();
    expect(afterUncheck.blocks[0].done_count).toBe(1);
    expect(afterUncheck.blocks[0].items.map((it) => it.done)).toEqual([false, true]);
  });

  it('ajuste inline de séries, reps, carga e descanso vale só no atendimento e grava no snapshot', () => {
    const other = student('Carla');
    createSchedule(db, { student_id: other.id, weekday: wd, start_time: '07:30', duration_min: 60, block_ids: [block.id] });
    const slotAppts = getDay(db, today).slots[0].appointments;
    const carlaAppt = slotAppts.find((a) => a.student_id === other.id);

    const [item1, item2] = appt.blocks[0].items;
    const adjusted = adjustExecutionItem(db, appt.id, {
      blockId: block.id,
      itemId: item1.id,
      sets: 4,
      reps: '12',
      load: '26 kg',
      rest: '90 s',
    });
    const adjItem = adjusted.blocks[0].items[0];
    expect(adjItem.sets).toBe(4);
    expect(adjItem.reps).toBe('12');
    expect(adjItem.load).toBe('26 kg');
    expect(adjItem.rest).toBe('90 s');
    expect(adjItem.adjusted).toBe(true);
    expect(adjItem.prescribed).toEqual({ sets: 3, reps: '12', load: '20 kg', rest: '' });

    // Não altera o bloco compartilhado nem a outra aluna do horário
    expect(getBlock(db, block.id).items[0].load).toBe('20 kg');
    expect(getAppointmentView(db, carlaAppt.id).blocks[0].items[0].load).toBe('20 kg');
    expect(getAppointmentView(db, carlaAppt.id).blocks[0].items[0].adjusted).toBe(false);

    // Concluir os dois exercícios grava os valores ajustados no snapshot
    toggleExecutionItem(db, appt.id, { blockId: block.id, itemId: item1.id, done: true });
    const doneView = toggleExecutionItem(db, appt.id, { blockId: block.id, itemId: item2.id, done: true });
    expect(doneView.blocks[0].execution.snapshot.items[0].load).toBe('26 kg');
    expect(doneView.blocks[0].execution.snapshot.items[0].sets).toBe(4);

    // Ajuste em bloco já concluído atualiza o snapshot ativo
    const afterExecAdjust = adjustExecutionItem(db, appt.id, {
      blockId: block.id,
      itemId: item1.id,
      sets: 4,
      reps: '10',
      load: '28 kg',
      rest: '75 s',
    });
    expect(afterExecAdjust.blocks[0].execution.snapshot.items[0].load).toBe('28 kg');
    expect(afterExecAdjust.blocks[0].execution.snapshot.items[0].reps).toBe('10');
  });

  it('restaurar padrão limpa override e valida limites de séries/reps', () => {
    const item1 = appt.blocks[0].items[0];
    adjustExecutionItem(db, appt.id, {
      blockId: block.id, itemId: item1.id, sets: 5, reps: '8', load: '30 kg', rest: '90 s',
    });
    const restored = adjustExecutionItem(db, appt.id, {
      blockId: block.id, itemId: item1.id, sets: 3, reps: '12', load: '20 kg', rest: '',
    });
    expect(restored.blocks[0].items[0].adjusted).toBe(false);
    expect(errorOf(() => adjustExecutionItem(db, appt.id, { blockId: block.id, itemId: item1.id, sets: 0, reps: '12' })).status).toBe(422);
    expect(errorOf(() => adjustExecutionItem(db, appt.id, { blockId: block.id, itemId: item1.id, sets: 25, reps: '12' })).status).toBe(422);
    expect(errorOf(() => adjustExecutionItem(db, appt.id, { blockId: block.id, itemId: item1.id, sets: 3, reps: '   ' })).status).toBe(422);
  });

  it('recusa ajuste inline quando atendimento está com falta', () => {
    setAttendance(db, appt.id, 'falta');
    const item1 = appt.blocks[0].items[0];
    expect(errorOf(() => adjustExecutionItem(db, appt.id, {
      blockId: block.id, itemId: item1.id, sets: 4, reps: '10', load: '22 kg', rest: '60 s',
    })).status).toBe(409);
  });
});

describe('edição e duplicação de blocos', () => {
  let block;
  let sch;
  beforeEach(() => {
    setup();
    block = createBlock(db, blockData());
    sch = createSchedule(db, { student_id: student('Ana').id, weekday: 1, start_time: '07:00', duration_min: 60, block_ids: [block.id] });
  });
  it('bloco em uso não é alterado sem escolha explícita', () => {
    const err = errorOf(() => updateBlock(db, block.id, blockData('25 kg')));
    expect(err.extra.code).toBe('BLOCK_IN_USE');
    expect(err.extra.students.map((s) => s.name)).toEqual(['Ana']);
    expect(getBlock(db, block.id).items[0].load).toBe('20 kg');
  });
  it('renomear sem mudar a estrutura não exige escolha', () => {
    expect(updateBlock(db, block.id, { ...blockData(), name: 'Superior A' }).name).toBe('Superior A');
  });
  it('salvar como cópia preserva o original e pode reassociar alunos', () => {
    const copy = saveBlockAsCopy(db, block.id, blockData('25 kg'), [sch.id]);
    expect(copy.id).not.toBe(block.id);
    expect(copy.name).toBe('Treino superior A (cópia)');
    expect(copy.source_block_id).toBe(block.id);
    expect(getBlock(db, block.id).items[0].load).toBe('20 kg');
    expect(getBlock(db, block.id).usage).toHaveLength(0);
    expect(copy.usage.map((u) => u.schedule_id)).toEqual([sch.id]);
  });
  it('duplicar cria bloco independente', () => {
    const d = duplicateBlockById(db, block.id);
    expect(d.items).toHaveLength(2);
    expect(d.usage).toHaveLength(0);
  });
});

describe('avaliações extensíveis', () => {
  beforeEach(setup);
  it('aceita novos tipos de medida sem mudar o esquema', () => {
    const peso = createMeasurementType(db, { name: 'Peso', unit: 'kg' });
    const coxa = createMeasurementType(db, { name: 'Coxa', unit: 'cm' });
    const s = student('Ana');
    createAssessment(db, s.id, { date: '2026-10-01', values: { [peso.id]: '70,5' } });
    createAssessment(db, s.id, { date: '2026-11-01', values: { [peso.id]: 69, [coxa.id]: 55 } });
    const list = listAssessments(db, s.id);
    expect(list[0].values[peso.id]).toBe(70.5);
    expect(list[1].values[coxa.id]).toBe(55);
    expect(errorOf(() => createMeasurementType(db, { name: 'peso', unit: 'kg' })).status).toBe(409);
  });
});

describe('demonstração', () => {
  it('carrega dados coerentes cobrindo os fluxos', () => {
    db = openDb(':memory:');
    seedDemo(db, path.join(os.tmpdir(), `rm-test-uploads-${process.pid}`));
    const n = (sql) => db.prepare(sql).get().n;
    expect(n("SELECT COUNT(*) n FROM appointments WHERE kind = 'remarcacao'")).toBe(1);
    expect(n("SELECT COUNT(*) n FROM appointments WHERE attendance = 'falta'")).toBeGreaterThan(1);
    expect(n('SELECT COUNT(*) n FROM executions')).toBeGreaterThan(20);
    expect(n("SELECT COUNT(*) n FROM exercises WHERE photo IS NOT NULL")).toBeGreaterThan(0);
    expect(n("SELECT COUNT(*) n FROM exercises WHERE photo IS NULL")).toBeGreaterThan(0);
    const full = db.prepare(`SELECT weekday, start_time, COUNT(*) n FROM schedules WHERE ends_on IS NULL
                              GROUP BY weekday, start_time HAVING n = 4`).all();
    expect(full.length).toBeGreaterThan(0);
    // snapshot antigo com 20 kg, bloco atual com 24 kg
    const old = db.prepare("SELECT snapshot FROM executions e JOIN blocks b ON b.id = e.block_id WHERE b.name = 'Treino superior A' LIMIT 1").get();
    if (old) expect(JSON.parse(old.snapshot).items[0].load).toBe('20 kg');
    expect(n('SELECT COUNT(*) n FROM student_restrictions WHERE active = 1')).toBeGreaterThanOrEqual(2);
  });
});

describe('anamnese PAR-Q e restrições físicas', () => {
  let s;
  let block;
  beforeEach(() => {
    setup();
    s = student('Ana');
    block = createBlock(db, blockData());
    createSchedule(db, { student_id: s.id, weekday: wd, start_time: '07:30', duration_min: 60, block_ids: [block.id] });
  });

  it('salva anamnese/PAR-Q e propaga alerta até a agenda', () => {
    const saved = saveAnamnesis(db, s.id, {
      parq: { heart: true, bone_joint: true },
      parq_date: today,
      medical_clearance: false,
      goals: 'Condicionamento',
    });
    expect(saved.parq_positive_count).toBe(2);
    expect(saved.parq_alert).toBe(true);

    const overview = studentOverview(db, s.id);
    expect(overview.student.parq_alert).toBe(true);
    expect(listStudents(db)[0].parq_alert).toBe(true);

    const dayAppt = getDay(db, today).slots[0].appointments[0];
    expect(dayAppt.student_parq_alert).toBe(true);

    const cleared = saveAnamnesis(db, s.id, { ...saved.anamnesis, medical_clearance: true });
    expect(cleared.parq_alert).toBe(false);
    expect(getAppointmentView(db, dayAppt.id).student_parq_alert).toBe(false);
  });

  it('cria, atualiza, resolve e exclui restrições com conflitos nos treinos e blocos', () => {
    const r = createRestriction(db, s.id, {
      title: 'Ombro direito dolorido',
      region: 'Ombro',
      severity: 'alta',
      notes: 'Evitar supino reto.',
      contraindicated_exercise_ids: [ex1.id],
    });
    expect(r.contraindicated_exercises).toEqual([{ id: ex1.id, name: 'Supino reto' }]);

    const dayAppt = getDay(db, today).slots[0].appointments[0];
    expect(dayAppt.student_restrictions).toHaveLength(1);
    expect(dayAppt.blocks[0].conflicts).toHaveLength(1);
    expect(dayAppt.blocks[0].conflicts[0].exercise_id).toBe(ex1.id);

    const b = getBlock(db, block.id);
    expect(b.student_restrictions).toHaveLength(1);
    expect(b.student_restrictions[0].student_name).toBe('Ana');

    const resolved = updateRestriction(db, r.id, { active: false });
    expect(resolved.active).toBe(false);
    expect(getAppointmentView(db, dayAppt.id).blocks[0].conflicts).toHaveLength(0);
    expect(getBlock(db, block.id).student_restrictions).toHaveLength(0);

    deleteRestriction(db, r.id);
    expect(listStudentRestrictions(db, s.id)).toHaveLength(0);
  });

  it('rejeita exercício inexistente ou data inválida na anamnese', () => {
    expect(errorOf(() => createRestriction(db, s.id, {
      title: 'Teste', severity: 'atencao', contraindicated_exercise_ids: [99999],
    })).status).toBe(422);
    expect(errorOf(() => saveAnamnesis(db, s.id, { parq_date: '2026-02-30' })).status).toBe(422);
  });

  it('personaliza modelo de anamnese, gera convite WhatsApp e salva resposta única do aluno', () => {
    const defSchema = getAnamnesisSchema(db);
    expect(defSchema.include_parq).toBe(true);
    const modifiedFields = defSchema.fields.map((f) => (f.key === 'allergies' ? { ...f, active: false } : f));
    modifiedFields.push({
      key: 'custom_pilates',
      label: 'Já praticou pilates?',
      section: 'Personalizados',
      type: 'yes_no',
      required: true,
      active: true,
      builtin: false,
    });
    const savedSchema = saveAnamnesisSchema(db, { include_parq: true, fields: modifiedFields });
    expect(savedSchema.fields.find((f) => f.key === 'allergies').active).toBe(false);
    expect(savedSchema.fields.find((f) => f.key === 'custom_pilates').active).toBe(true);

    const inv1 = createAnamnesisInvite(db, s.id);
    const inv2 = createAnamnesisInvite(db, s.id);
    // Convite anterior foi revogado ao gerar o novo
    expect(errorOf(() => getPublicAnamnesis(db, inv1.token, '10.1.0.1')).status).toBe(410);
    expect(latestAnamnesisInvite(db, s.id).status).toBe('pending');

    const pub = getPublicAnamnesis(db, inv2.token, '10.1.0.1');
    expect(pub.first_name).toBe('Ana');
    expect(pub).not.toHaveProperty('phone');
    expect(pub.schema.fields.some((f) => f.key === 'allergies')).toBe(false);
    expect(pub.schema.fields.some((f) => f.key === 'custom_pilates')).toBe(true);

    const submitted = submitPublicAnamnesis(db, inv2.token, {
      parq: { bone_joint: true },
      answers: {
        birth_date: '1991-04-10',
        goals: 'Fortalecimento geral',
        custom_pilates: true,
      },
      medical_clearance: true, // ignorado no envio público
      declaration_accepted: true,
    }, '10.1.0.1');
    expect(submitted.ok).toBe(true);
    expect(latestAnamnesisInvite(db, s.id).status).toBe('used');

    const overview = studentOverview(db, s.id);
    expect(overview.student.anamnesis.answers.custom_pilates).toBe(true);
    expect(overview.student.anamnesis.goals).toBe('Fortalecimento geral');
    expect(overview.student.anamnesis.submitted_by_student_at).toBeTruthy();
    expect(overview.student.anamnesis.medical_clearance).toBe(false);
    expect(overview.student.parq_alert).toBe(true);

    // Reutilizar o link já enviado falha com 410
    expect(errorOf(() => getPublicAnamnesis(db, inv2.token, '10.1.0.1')).status).toBe(410);

    const reset = resetAnamnesisSchema(db);
    expect(reset.fields.find((f) => f.key === 'custom_pilates')).toBeUndefined();
    expect(reset.fields.find((f) => f.key === 'allergies').active).toBe(true);
  });

  it('salva, atualiza, limpa feedback da sessão (RPE e dor) e retorna último feedback na próxima aula', () => {
    const s = createStudent(db, { name: 'Carla' });
    const blk = createBlock(db, { name: 'Treino A', items: [{ exercise_id: ex1.id, sets: 3, reps: '12' }] });
    const nextDay = addDays(today, 7);
    createSchedule(db, {
      student_id: s.id,
      weekday: weekdayOf(today),
      start_time: '10:00',
      duration_min: 60,
      starts_on: today,
      block_ids: [blk.id],
    });

    const appt1 = getDay(db, today).slots[0].appointments[0];
    expect(appt1.feedback).toBeNull();
    expect(appt1.last_feedback).toBeNull();

    // Validações de entrada
    expect(errorOf(() => saveSessionFeedback(db, appt1.id, { rpe: 0 })).status).toBe(400);
    expect(errorOf(() => saveSessionFeedback(db, appt1.id, { rpe: 11 })).status).toBe(400);
    expect(errorOf(() => saveSessionFeedback(db, appt1.id, { pain_level: 'extrema' })).status).toBe(400);

    const saved = saveSessionFeedback(db, appt1.id, {
      rpe: 8,
      pain_level: 'leve',
      pain_region: 'joelho direito',
      notes: 'Boa evolução no agachamento.',
    });
    expect(saved.feedback).toMatchObject({
      rpe: 8,
      pain_level: 'leve',
      pain_region: 'joelho direito',
      notes: 'Boa evolução no agachamento.',
    });

    // Próxima aula enxerga last_feedback da aula anterior
    const appt2 = getDay(db, nextDay).slots[0].appointments[0];
    expect(appt2.feedback).toBeNull();
    expect(appt2.last_feedback).toMatchObject({
      date: today,
      rpe: 8,
      pain_level: 'leve',
      pain_region: 'joelho direito',
    });

    // Ao mudar dor para nenhuma, pain_region é limpo
    const updated = saveSessionFeedback(db, appt1.id, {
      rpe: 6,
      pain_level: 'nenhuma',
      pain_region: 'joelho direito',
      notes: '',
    });
    expect(updated.feedback).toMatchObject({
      rpe: 6,
      pain_level: 'nenhuma',
      pain_region: '',
      notes: '',
    });

    // Limpeza total remove o registro
    const cleared = saveSessionFeedback(db, appt1.id, {
      rpe: null,
      pain_level: 'nenhuma',
      notes: '',
    });
    expect(cleared.feedback).toBeNull();

    // Falta registrada bloqueia feedback
    setAttendance(db, appt2.id, 'falta');
    expect(errorOf(() => saveSessionFeedback(db, appt2.id, { rpe: 5 })).status).toBe(409);
  });

  it('substitui exercício pontualmente no atendimento sem alterar o bloco nem outros dias', () => {
    const s = createStudent(db, { name: 'Marcos' });
    createRestriction(db, s.id, {
      title: 'Condromalácia',
      region: 'Joelho',
      severity: 'alta',
      contraindicated_exercise_ids: [ex1.id],
    });
    const blk = createBlock(db, {
      name: 'Treino Pernas',
      items: [{ exercise_id: ex1.id, sets: 3, reps: '12', load: '20 kg', rest: '60 s' }],
    });
    createSchedule(db, {
      student_id: s.id,
      weekday: weekdayOf(today),
      start_time: '11:00',
      duration_min: 60,
      starts_on: today,
      block_ids: [blk.id],
    });

    const appt1 = getDay(db, today).slots.flatMap((sl) => sl.appointments).find((a) => a.student_id === s.id);
    const item = appt1.blocks[0].items[0];
    expect(appt1.blocks[0].conflicts).toHaveLength(1);

    // Exercício inexistente falha
    expect(errorOf(() => adjustExecutionItem(db, appt1.id, {
      blockId: blk.id,
      itemId: item.id,
      exerciseId: 99999,
      sets: 3,
      reps: '12',
    })).status).toBe(422);

    // Substitui apenas neste atendimento
    const swapped = adjustExecutionItem(db, appt1.id, {
      blockId: blk.id,
      itemId: item.id,
      exerciseId: ex2.id,
      sets: 4,
      reps: '10',
      load: '25 kg',
      rest: '60 s',
    });
    const swappedBlock = swapped.blocks[0];
    const swappedItem = swappedBlock.items[0];
    expect(swappedItem.substituted).toBe(true);
    expect(swappedItem.adjusted).toBe(true);
    expect(swappedItem.exercise_id).toBe(ex2.id);
    expect(swappedItem.exercise_name).toBe(ex2.name);
    expect(swappedItem.prescribed_exercise.exercise_id).toBe(ex1.id);
    expect(swappedItem.prescribed_exercise.exercise_name).toBe(ex1.name);
    expect(swappedBlock.conflicts).toHaveLength(0);

    // Bloco compartilhado e próxima semana permanecem intactos
    expect(getBlock(db, blk.id).items[0].exercise_id).toBe(ex1.id);
    const nextWeek = getDay(db, addDays(today, 7)).slots.flatMap((sl) => sl.appointments).find((a) => a.student_id === s.id);
    expect(nextWeek.blocks[0].items[0].exercise_id).toBe(ex1.id);
    expect(nextWeek.blocks[0].items[0].substituted).toBe(false);

    // Restaura padrão
    const restored = adjustExecutionItem(db, appt1.id, {
      blockId: blk.id,
      itemId: item.id,
      exerciseId: swappedItem.prescribed_exercise.exercise_id,
      sets: swappedItem.prescribed.sets,
      reps: swappedItem.prescribed.reps,
      load: swappedItem.prescribed.load,
      rest: swappedItem.prescribed.rest,
    });
    expect(restored.blocks[0].items[0].substituted).toBe(false);
    expect(restored.blocks[0].items[0].adjusted).toBe(false);
    expect(restored.blocks[0].items[0].exercise_id).toBe(ex1.id);
  });

  it('notifica renovações de anamnese no painel respeitando 6 meses, data personalizada e sem renovação', () => {
    const sExpired = createStudent(db, { name: 'Beatriz Vencida' });
    const sCustom = createStudent(db, { name: 'Daniel Personalizado' });
    const sNone = createStudent(db, { name: 'Elena Boca a Boca' });

    // 7 meses atrás -> vencida no padrão de 6 meses
    const oldDate = addDays(today, -220);
    saveAnamnesis(db, sExpired.id, { parq_date: oldDate, renewal_mode: 'auto' });

    // Data personalizada daqui a 5 dias -> vence em breve
    saveAnamnesis(db, sCustom.id, { renewal_mode: 'custom', renewal_date: addDays(today, 5) });

    // Sem renovação mesmo com data antiga
    saveAnamnesis(db, sNone.id, { parq_date: oldDate, renewal_mode: 'none' });

    const d = dashboard(db);
    expect(d.anamnesis_renewals.map((r) => r.student_id)).toEqual([sExpired.id, sCustom.id]);
    expect(d.anamnesis_renewals[0].status).toBe('expired');
    expect(d.anamnesis_renewals[1].status).toBe('due_soon');
    expect(studentOverview(db, sNone.id).anamnesis_renewal.status).toBe('none');

    // Desativar renovação globalmente remove apenas os automáticos (mantém data personalizada explícita)
    setSetting(db, 'anamnesis_validity_months', '0');
    const dGlobalOff = dashboard(db);
    expect(dGlobalOff.anamnesis_renewals.map((r) => r.student_id)).toEqual([sCustom.id]);
  });

  it('notifica reavaliação física periódica no painel (60 dias padrão, personalizada e sem lembrete)', () => {
    const tipo = createMeasurementType(db, { name: 'Peso', unit: 'kg' });
    const sOverdue = createStudent(db, { name: 'Fernanda Atrasada' });
    const sCustom = createStudent(db, { name: 'Gabriel Personalizado' });
    const sNone = createStudent(db, { name: 'Helena Sem Lembrete' });

    // Avaliação de 70 dias atrás -> atrasada no padrão de 60 dias
    const date70 = addDays(today, -70);
    createAssessment(db, sOverdue.id, { date: date70, values: { [tipo.id]: 64 } });
    createAssessment(db, sNone.id, { date: date70, values: { [tipo.id]: 70 } });

    saveAssessmentReminder(db, sNone.id, { mode: 'none' });
    saveAssessmentReminder(db, sCustom.id, { mode: 'custom', date: addDays(today, 3) });

    const d = dashboard(db);
    expect(d.assessment_reminders.map((r) => r.student_id)).toEqual([sOverdue.id, sCustom.id]);
    expect(d.assessment_reminders[0].status).toBe('overdue');
    expect(d.assessment_reminders[1].status).toBe('due_soon');
    expect(studentOverview(db, sNone.id).assessment_status.status).toBe('none');

    // Desativar lembrete globalmente remove apenas os automáticos (mantém data personalizada explícita)
    setSetting(db, 'assessment_interval_days', '0');
    const dOff = dashboard(db);
    expect(dOff.assessment_reminders.map((r) => r.student_id)).toEqual([sCustom.id]);
  });

  it('mostra última execução no atendimento seguinte e gera histórico real de progressão de cargas', () => {
    const s = createStudent(db, { name: 'Juliana' });
    const blk = createBlock(db, {
      name: 'Inferiores',
      items: [{ exercise_id: ex1.id, sets: 3, reps: '10', load: '20 kg', rest: '60 s' }],
    });
    createSchedule(db, {
      student_id: s.id,
      weekday: weekdayOf(today),
      start_time: '15:00',
      duration_min: 60,
      starts_on: today,
      block_ids: [blk.id],
    });

    const week2 = addDays(today, 7);
    const appt1 = getDay(db, today).slots.flatMap((sl) => sl.appointments).find((a) => a.student_id === s.id);
    const item = appt1.blocks[0].items[0];
    expect(item.last_execution).toBeNull();

    // Aula 1: ajusta carga real para 24 kg e conclui
    adjustExecutionItem(db, appt1.id, {
      blockId: blk.id,
      itemId: item.id,
      sets: 3,
      reps: '10',
      load: '24 kg',
      rest: '60 s',
    });
    toggleExecutionItem(db, appt1.id, { blockId: blk.id, itemId: item.id, done: true });

    // Aula 2: vê a última carga real (24 kg) como referência e progride para 28 kg
    const appt2 = getDay(db, week2).slots.flatMap((sl) => sl.appointments).find((a) => a.student_id === s.id);
    const item2 = appt2.blocks[0].items[0];
    expect(item2.last_execution).toMatchObject({
      date: today,
      sets: 3,
      reps: '10',
      load: '24 kg',
    });

    adjustExecutionItem(db, appt2.id, {
      blockId: blk.id,
      itemId: item2.id,
      sets: 4,
      reps: '8',
      load: '28 kg',
      rest: '75 s',
    });
    toggleExecutionItem(db, appt2.id, { blockId: blk.id, itemId: item2.id, done: true });

    const prog = studentLoadProgression(db, s.id);
    expect(prog).toHaveLength(1);
    expect(prog[0]).toMatchObject({
      exercise_id: ex1.id,
      sessions: 2,
      best_load: 28,
      variation: { absolute: 4, percent: 16.7 },
    });
    expect(prog[0].last).toMatchObject({ date: week2, load: '28 kg', numeric_load: 28 });
    // Bloco compartilhado continua com 20 kg prescritos
    expect(getBlock(db, blk.id).items[0].load).toBe('20 kg');
  });
});
