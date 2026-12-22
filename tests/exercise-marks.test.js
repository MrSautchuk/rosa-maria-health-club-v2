// Testes da marcação por exercício (RF-19, ADR-0008, RN-12, RN-E5, RN-E6). Arquivo novo, escrito pela
// tarefa #87: banco em memória, serviços reais. Não altera os testes travados.
import { describe, it, expect, beforeEach } from 'vitest';
import { randomUUID } from 'node:crypto';
import { openDb, wipe } from '../server/db.js';
import { migrate } from '../server/migrations.js';
import { createExercise } from '../server/services/exercises.js';
import { createBlock } from '../server/services/blocks.js';
import { createSchedule } from '../server/services/schedules.js';
import { createStudent, studentOverview } from '../server/services/students.js';
import {
  getDay, setAttendance, studentLoadProgression, adjustExecutionItem,
} from '../server/services/appointments.js';
import { markExercise, undoExerciseMark } from '../server/services/exercise-marks.js';
import { dashboard } from '../server/services/dashboard.js';
import { toISODate, weekdayOf } from '../shared/domain/time.js';

const today = toISODate();
const wd = weekdayOf(today);

let db;
let ex1;
let ex2;
let block;
let appt;

const errorOf = (fn) => {
  try { fn(); } catch (e) { return e; }
  throw new Error('esperava erro');
};

function setup() {
  db = openDb(':memory:');
  ex1 = createExercise(db, { name: 'Supino reto' });
  ex2 = createExercise(db, { name: 'Puxada frontal' });
  block = createBlock(db, {
    name: 'Treino superior A',
    items: [
      { exercise_id: ex1.id, sets: 3, reps: '12', load: '20 kg' },
      { exercise_id: ex2.id, sets: 3, reps: '10', load: '30 kg' },
    ],
  });
  const ana = createStudent(db, { name: 'Ana' });
  createSchedule(db, { student_id: ana.id, weekday: wd, start_time: '07:30', duration_min: 60, block_ids: [block.id] });
  appt = getDay(db, today).slots[0].appointments[0];
}

const markBody = (position, exerciseId, uid = randomUUID()) => ({
  uid,
  block_id: block.id,
  position,
  exercise_id: exerciseId,
});
const countRows = (sql) => db.prepare(sql).get().n;

describe('marcação por exercício: marcar e desmarcar', () => {
  beforeEach(setup);

  it('marca um exercício e mostra o selo de andamento', () => {
    const view = markExercise(db, appt.id, markBody(0, ex1.id));
    const [first, second] = view.blocks[0].items;
    expect(first.done).toBe(true);
    expect(first.mark.uid).toMatch(/^[0-9a-f-]{36}$/);
    expect(first.mark.origin).toBe('computer');
    expect(second.done).toBe(false);
    expect(second.mark).toBeNull();
    expect(view.blocks[0].progress).toEqual({ done: 1, total: 2, complete: false, label: '1/2 exercícios' });
    expect(view.blocks[0].completed).toBe(false);
  });

  it('guarda a fotografia do exercício no momento da marcação (RN-E5)', () => {
    const view = markExercise(db, appt.id, markBody(0, ex1.id));
    expect(view.blocks[0].items[0].mark.snapshot).toMatchObject({
      block_name: 'Treino superior A',
      exercise_name: 'Supino reto',
      sets: 3,
      reps: '12',
      load: '20 kg',
      position: 0,
    });
  });

  it('é idempotente pelo uid: repetir o mesmo pedido não cria outra linha', () => {
    const body = markBody(0, ex1.id);
    markExercise(db, appt.id, body);
    markExercise(db, appt.id, body);
    expect(countRows('SELECT COUNT(*) AS n FROM exercise_marks')).toBe(1);
  });

  it('não cria segunda marcação ativa para o mesmo exercício, mesmo com outro uid', () => {
    markExercise(db, appt.id, markBody(0, ex1.id));
    const view = markExercise(db, appt.id, markBody(0, ex1.id));
    expect(countRows('SELECT COUNT(*) AS n FROM exercise_marks WHERE undone_at IS NULL')).toBe(1);
    expect(view.blocks[0].progress.done).toBe(1);
  });

  it('marcar todos os exercícios conta o treino como realizado (RN-12)', () => {
    markExercise(db, appt.id, markBody(0, ex1.id));
    const view = markExercise(db, appt.id, markBody(1, ex2.id));
    expect(view.blocks[0].progress).toEqual({ done: 2, total: 2, complete: true, label: '2/2 exercícios' });
    expect(view.blocks[0].completed).toBe(true);
    expect(view.blocks[0].done_count).toBe(2);
    expect(view.blocks[0].total_count).toBe(2);
  });

  it('desmarcar grava undone_at e não apaga a linha (RN-E6)', () => {
    const uid = randomUUID();
    markExercise(db, appt.id, markBody(0, ex1.id, uid));
    const view = undoExerciseMark(db, uid);
    expect(view.blocks[0].items[0].done).toBe(false);
    expect(view.blocks[0].progress.label).toBe('0/2 exercícios');
    expect(countRows('SELECT COUNT(*) AS n FROM exercise_marks')).toBe(1);
    expect(countRows('SELECT COUNT(*) AS n FROM exercise_marks WHERE undone_at IS NOT NULL AND undone_origin = \'computer\'')).toBe(1);
  });

  it('desmarcar um exercício de treino completo volta o treino para em andamento', () => {
    const uid = randomUUID();
    markExercise(db, appt.id, markBody(0, ex1.id, uid));
    markExercise(db, appt.id, markBody(1, ex2.id));
    const view = undoExerciseMark(db, uid);
    expect(view.blocks[0].completed).toBe(false);
    expect(view.blocks[0].progress.label).toBe('1/2 exercícios');
  });

  it('desmarcar de novo não dá erro (idempotente)', () => {
    const uid = randomUUID();
    markExercise(db, appt.id, markBody(0, ex1.id, uid));
    undoExerciseMark(db, uid);
    expect(() => undoExerciseMark(db, uid)).not.toThrow();
  });

  it('marcar de novo depois de desmarcar cria uma linha nova', () => {
    const uid = randomUUID();
    markExercise(db, appt.id, markBody(0, ex1.id, uid));
    undoExerciseMark(db, uid);
    const view = markExercise(db, appt.id, markBody(0, ex1.id));
    expect(view.blocks[0].items[0].done).toBe(true);
    expect(countRows('SELECT COUNT(*) AS n FROM exercise_marks')).toBe(2);
  });

  it('desmarcar uid que não existe responde 404', () => {
    expect(errorOf(() => undoExerciseMark(db, randomUUID())).status).toBe(404);
  });

  it('uid inválido responde 422 nas duas rotas', () => {
    expect(errorOf(() => markExercise(db, appt.id, markBody(0, ex1.id, 'nao-e-uuid'))).status).toBe(422);
    expect(errorOf(() => undoExerciseMark(db, 'nao-e-uuid')).status).toBe(422);
  });
});

describe('marcação por exercício: regras e conferências', () => {
  beforeEach(setup);

  it('falta registrada trava marcar e desmarcar, com o texto T-08.7', () => {
    const uid = randomUUID();
    markExercise(db, appt.id, markBody(0, ex1.id, uid));
    setAttendance(db, appt.id, 'falta');
    const msg = 'Falta registrada: os exercícios ficam travados. Para marcar, mude para Presente.';
    const marking = errorOf(() => markExercise(db, appt.id, markBody(1, ex2.id)));
    expect(marking.status).toBe(409);
    expect(marking.message).toBe(msg);
    const undoing = errorOf(() => undoExerciseMark(db, uid));
    expect(undoing.status).toBe(409);
    expect(undoing.message).toBe(msg);
  });

  it('exercício enviado não bate com a posição (treino editado) responde 409', () => {
    const err = errorOf(() => markExercise(db, appt.id, markBody(0, ex2.id)));
    expect(err.status).toBe(409);
    expect(countRows('SELECT COUNT(*) AS n FROM exercise_marks')).toBe(0);
  });

  it('confere o exercício já substituído neste atendimento (ajuste da aula)', () => {
    adjustExecutionItem(db, appt.id, { blockId: block.id, itemId: appt.blocks[0].items[0].id, exerciseId: ex2.id, sets: 3, reps: '12', load: '', rest: '' });
    const view = markExercise(db, appt.id, markBody(0, ex2.id));
    expect(view.blocks[0].items[0].done).toBe(true);
    expect(view.blocks[0].items[0].mark.snapshot.exercise_name).toBe('Puxada frontal');
  });

  it('bloco que não está previsto no atendimento responde 422', () => {
    const other = createBlock(db, { name: 'Outro', items: [{ exercise_id: ex1.id, sets: 1, reps: '5', load: '' }] });
    const err = errorOf(() => markExercise(db, appt.id, { ...markBody(0, ex1.id), block_id: other.id }));
    expect(err.status).toBe(422);
  });

  it('posição fora do treino responde 422', () => {
    const err = errorOf(() => markExercise(db, appt.id, markBody(5, ex1.id)));
    expect(err.status).toBe(422);
  });

  it('atendimento inexistente responde 404', () => {
    expect(errorOf(() => markExercise(db, 999999, markBody(0, ex1.id))).status).toBe(404);
  });
});

describe('marcação por exercício: histórico, progressão e banco', () => {
  beforeEach(setup);

  it('a marcação entra na progressão de cargas do aluno', () => {
    markExercise(db, appt.id, markBody(0, ex1.id));
    const progression = JSON.stringify(studentLoadProgression(db, appt.student_id));
    expect(progression).toContain('Supino reto');
  });

  it('a ficha do aluno mostra o histórico por exercício (RF-10)', () => {
    const uid = randomUUID();
    markExercise(db, appt.id, markBody(0, ex1.id, uid));
    undoExerciseMark(db, uid);
    const overview = studentOverview(db, appt.student_id);
    expect(overview.exercise_marks).toHaveLength(1);
    expect(overview.exercise_marks[0]).toMatchObject({ uid, undone_at: expect.any(String) });
    expect(overview.exercise_marks[0].snapshot.exercise_name).toBe('Supino reto');
  });

  it('a visão geral conta o treino realizado pela marcação por exercício (RN-12)', () => {
    expect(dashboard(db).counts.today_done_blocks).toBe(0);
    markExercise(db, appt.id, markBody(0, ex1.id));
    expect(dashboard(db).counts.today_done_blocks).toBe(0);
    markExercise(db, appt.id, markBody(1, ex2.id));
    expect(dashboard(db).counts.today_done_blocks).toBe(1);
  });

  it('migração é idempotente: rodar de novo não muda nem quebra', () => {
    expect(() => { migrate(db); migrate(db); }).not.toThrow();
  });

  it('limpar tudo (wipe) apaga as marcações antes dos atendimentos, sem erro de chave estrangeira', () => {
    markExercise(db, appt.id, markBody(0, ex1.id));
    expect(() => wipe(db)).not.toThrow();
    expect(countRows('SELECT COUNT(*) AS n FROM exercise_marks')).toBe(0);
  });
});

