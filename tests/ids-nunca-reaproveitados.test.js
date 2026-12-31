// Decisão de 22/12/2026: id de registro excluído nunca volta. Sem AUTOINCREMENT o SQLite reaproveita o maior id livre.
// A migração recria as tabelas com AUTOINCREMENT, preserva dados, FKs e índices, e roda de novo sem mudar nada.
import { describe, it, expect } from 'vitest';
import { openDb } from '../server/db.js';
import { migrate, recriarTabela } from '../server/migrations.js';
import { deleteStudentForAdmin } from '../server/services/admin-students.js';

const TABELAS = [
  'students', 'student_restrictions', 'anamnesis_invites', 'appointments', 'schedules', 'executions',
  'execution_items', 'assessments', 'exercise_marks', 'sync_conflicts', 'notifications',
];
const ATOR = { id: 1, username: 'superuser', role_code: 'superuser' };

// Põe a tabela no estado antigo (sem AUTOINCREMENT), como estava antes da migração.
const envelhecer = (db, tabela) => recriarTabela(db, tabela, (sql) => sql.replace(' AUTOINCREMENT', ''));
const sqlDe = (db, tabela) => db.prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?`).get(tabela).sql;
// internal_code e birth_date vêm da migração 4 (portal da nutricionista): a comparação de dados ignora essas duas colunas.
const semColunasNovas = ({ internal_code: _codigo, birth_date: _nascimento, ...resto }) => resto;

describe('ids de aluno e atendimento nunca reaproveitados', () => {
  it('excluir o último aluno e cadastrar outro gera id diferente', () => {
    const db = openDb(':memory:');
    const primeiro = Number(db.prepare(`INSERT INTO students (name) VALUES ('Ana')`).run().lastInsertRowid);
    deleteStudentForAdmin(db, { actor: ATOR }, primeiro, 'Ana');
    const segundo = Number(db.prepare(`INSERT INTO students (name) VALUES ('Bia')`).run().lastInsertRowid);
    expect(segundo).toBeGreaterThan(primeiro);
  });

  it('o mesmo vale para atendimentos apagados', () => {
    const db = openDb(':memory:');
    const aluno = Number(db.prepare(`INSERT INTO students (name) VALUES ('Ana')`).run().lastInsertRowid);
    const insert = () => Number(db.prepare(`INSERT INTO appointments (student_id, date, start_time, duration_min)
      VALUES (?, '2026-12-22', '08:00', 50)`).run(aluno).lastInsertRowid);
    const primeiro = insert();
    db.prepare('DELETE FROM appointments WHERE id = ?').run(primeiro);
    expect(insert()).toBeGreaterThan(primeiro);
  });
});

describe('migração de ids com banco populado', () => {
  it('preserva os dados, as FKs e os índices, e garante AUTOINCREMENT em todas as tabelas', () => {
    const db = openDb(':memory:');
    for (const t of TABELAS) envelhecer(db, t);
    expect(TABELAS.every((t) => !/AUTOINCREMENT/i.test(sqlDe(db, t)))).toBe(true);

    const ana = Number(db.prepare(`INSERT INTO students (name, phone) VALUES ('Ana', '11999')`).run().lastInsertRowid);
    const bia = Number(db.prepare(`INSERT INTO students (name) VALUES ('Bia')`).run().lastInsertRowid);
    const appt = Number(db.prepare(`INSERT INTO appointments (student_id, date, start_time, duration_min)
      VALUES (?, '2026-12-22', '08:00', 50)`).run(ana).lastInsertRowid);
    db.prepare(`INSERT INTO assessments (student_id, date) VALUES (?, '2026-12-01')`).run(bia);
    const antes = {
      students: db.prepare('SELECT * FROM students ORDER BY id').all().map(semColunasNovas),
      appointments: db.prepare('SELECT * FROM appointments ORDER BY id').all(),
      assessments: db.prepare('SELECT * FROM assessments ORDER BY id').all(),
    };
    const indicesAntes = db.prepare(`SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'appointments' ORDER BY name`)
      .all().map((i) => i.name);

    migrate(db);

    expect(TABELAS.every((t) => /AUTOINCREMENT/i.test(sqlDe(db, t)))).toBe(true);
    expect(db.prepare('SELECT * FROM students ORDER BY id').all().map(semColunasNovas)).toEqual(antes.students);
    expect(db.prepare('SELECT * FROM appointments ORDER BY id').all()).toEqual(antes.appointments);
    expect(db.prepare('SELECT * FROM assessments ORDER BY id').all()).toEqual(antes.assessments);
    expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    expect(db.prepare('PRAGMA foreign_keys').get().foreign_keys).toBe(1);
    expect(db.prepare('SELECT student_id FROM appointments WHERE id = ?').get(appt).student_id).toBe(ana);
    const fkDeAppt = db.prepare('PRAGMA foreign_key_list(appointments)').all().map((f) => f.table);
    expect(fkDeAppt).toContain('students');
    const indicesDepois = db.prepare(`SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'appointments' ORDER BY name`)
      .all().map((i) => i.name);
    expect(indicesDepois).toEqual(indicesAntes);

    // Depois da migração, o último aluno excluído não tem o id reaproveitado.
    deleteStudentForAdmin(db, { actor: ATOR }, bia, 'Bia');
    expect(Number(db.prepare(`INSERT INTO students (name) VALUES ('Caio')`).run().lastInsertRowid)).toBeGreaterThan(bia);
  });

  it('o id inicial respeita os alunos já excluídos registrados na auditoria', () => {
    const db = openDb(':memory:');
    for (const t of TABELAS) envelhecer(db, t);
    db.prepare(`INSERT INTO audit_log (at, action, target_type, target_id) VALUES ('2026-12-20T10:00:00.000Z', 'aluno_excluido', 'aluno', '50')`).run();
    db.prepare(`INSERT INTO students (name) VALUES ('Ana')`).run();

    migrate(db);

    expect(Number(db.prepare(`INSERT INTO students (name) VALUES ('Bia')`).run().lastInsertRowid)).toBe(51);
  });

  it('rodar a migração de novo não muda nada', () => {
    const db = openDb(':memory:');
    db.prepare(`INSERT INTO students (name) VALUES ('Ana')`).run();
    const antes = TABELAS.map((t) => sqlDe(db, t));
    migrate(db);
    migrate(db);
    expect(TABELAS.map((t) => sqlDe(db, t))).toEqual(antes);
    expect(db.prepare('SELECT COUNT(*) AS n FROM students').get().n).toBe(1);
    expect(db.prepare('PRAGMA foreign_keys').get().foreign_keys).toBe(1);
  });
});
