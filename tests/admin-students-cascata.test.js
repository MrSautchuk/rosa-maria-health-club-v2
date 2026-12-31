// Exclusão de aluno pelo superuser (decisão do Allan, 22/12/2026): a exclusão em cascata apaga tudo o que é do
// aluno e não toca no vizinho; a trilha não guarda nome nem dado de saúde; falha no meio não apaga nada; as
// fotos do aluno saem do disco sem levar as de outro aluno com id parecido (1 e 12).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { deleteStudentForAdmin, listStudentsForAdmin } from '../server/services/admin-students.js';

const MARCA = 'Marcador Zeca Sumico';
const FONE_1 = '11 91111-1111';
const NOTA_1 = 'nota-sensivel-marcador-1';
const ACTOR = { id: 1, username: 'allan', role_code: 'superuser', ip: '127.0.0.1' };

let db;
const count = (sql, ...args) => db.prepare(sql).get(...args).n;
const tablesOf = () => db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all().map((r) => r.name);
const columnsOf = (table) => db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
const dumpAll = () => JSON.stringify(tablesOf().map((t) => [t, db.prepare(`SELECT * FROM ${t}`).all()]));
// Erro lançado pela função (ou undefined se não lançou).
const errorOf = (fn) => { try { fn(); return undefined; } catch (err) { return err; } };

// Cria um aluno com uma linha em cada tabela ligada a ele. Aluno n: atendimentos 10n e 10n+1, avaliação n, programação n.
function fillStudent(id, name, phone, nota) {
  const apptA = id * 10;
  const apptR = id * 10 + 1;
  const mark = randomUUID();
  const device = randomUUID();
  db.prepare('INSERT INTO students (id, name, phone, notes) VALUES (?, ?, ?, ?)').run(id, name, phone, nota);
  db.prepare('INSERT INTO student_restrictions (id, student_id, title, notes) VALUES (?, ?, ?, ?)').run(id, id, 'Lesão no joelho', nota);
  db.prepare('INSERT INTO anamnesis_invites (id, student_id, token_hash, expires_at) VALUES (?, ?, ?, ?)')
    .run(id, id, String(id).padStart(64, 'h'), '2027-01-01T00:00:00Z');
  db.prepare('INSERT INTO blocks (id, name) VALUES (?, ?)').run(id, `Bloco ${id}`);
  db.prepare('INSERT INTO block_items (id, block_id, exercise_id, position, sets) VALUES (?, ?, 1, 0, 3)').run(id, id);
  db.prepare("INSERT INTO schedules (id, student_id, weekday, start_time, duration_min, starts_on) VALUES (?, ?, 1, '08:00', 60, '2026-01-01')")
    .run(id, id);
  db.prepare('INSERT INTO schedule_blocks (schedule_id, block_id, position) VALUES (?, ?, 0)').run(id, id);
  db.prepare(`INSERT INTO appointments (id, student_id, date, start_time, duration_min, schedule_id, attendance, block_ids)
    VALUES (?, ?, '2026-12-01', '08:00', 60, ?, 'presente', '[]')`).run(apptA, id, id);
  db.prepare(`INSERT INTO appointments (id, student_id, date, start_time, duration_min, kind, origin_appointment_id, block_ids)
    VALUES (?, ?, '2026-12-08', '09:00', 60, 'remarcacao', ?, '[]')`).run(apptR, id, apptA);
  db.prepare("INSERT INTO executions (id, appointment_id, student_id, block_id, done_at, snapshot) VALUES (?, ?, ?, ?, '2026-12-01T09:00:00Z', '{}')")
    .run(id, apptA, id, id);
  db.prepare("INSERT INTO execution_items (appointment_id, block_id, block_item_id, exercise_id, done_at) VALUES (?, ?, ?, 1, '2026-12-01T09:00:00Z')")
    .run(apptA, id, id);
  db.prepare('INSERT INTO appointment_item_overrides (appointment_id, block_id, block_item_id, exercise_id, sets, updated_at) VALUES (?, ?, ?, 1, 4, ?)')
    .run(apptA, id, id, '2026-12-01T09:00:00Z');
  db.prepare("INSERT INTO session_feedback (appointment_id, student_id, rpe, notes, updated_at) VALUES (?, ?, 7, ?, '2026-12-01T10:00:00Z')")
    .run(apptA, id, nota);
  db.prepare("INSERT INTO assessments (id, student_id, date, notes) VALUES (?, ?, '2026-11-01', ?)").run(id, id, nota);
  db.prepare('INSERT INTO assessment_values (assessment_id, measurement_type_id, value) VALUES (?, 1, 70)').run(id);
  db.prepare(`INSERT INTO exercise_marks (uid, appointment_id, student_id, block_id, position, exercise_id, snapshot, done_at, origin)
    VALUES (?, ?, ?, ?, 0, 1, '{"nome":"x"}', '2026-12-01T09:05:00Z', 'celular-teste')`).run(mark, apptA, id, id);
  db.prepare('INSERT INTO devices (id, name, token_hash) VALUES (?, ?, ?)').run(device, `Celular ${id}`, String(id).padStart(64, 'd'));
  // Operações de sincronização (ficam como idempotência) e os conflitos ligados ao aluno.
  const ops = [randomUUID(), randomUUID(), randomUUID()];
  for (const op of ops) {
    db.prepare(`INSERT INTO sync_ops (op_uid, device_id, kind, result, response) VALUES (?, ?, 'attendance', 'conflict', '{"op_uid":"x","duplicate":false}')`)
      .run(op, device);
  }
  const conflict = (op, type, entity) => db.prepare(`INSERT INTO sync_conflicts
      (op_uid, entity_type, entity_id, field, kind, rule, winner, server_value, device_value, device_changed_at, device_id)
    VALUES (?, ?, ?, 'attendance', 'both_changed', 'latest_wins', 'server', 'presente', 'falta', '2026-12-01T09:00:00Z', ?)`)
    .run(op, type, entity, device);
  conflict(ops[0], 'appointment', String(apptA));
  conflict(ops[1], 'exercise_mark', mark);
  conflict(ops[2], 'assessment', String(id));
  const conflictId = db.prepare('SELECT MAX(id) AS n FROM sync_conflicts').get().n;
  // Aviso de falta leva o nome no texto; aviso de conflito aponta para o conflito.
  db.prepare("INSERT INTO notifications (kind, ref_type, ref_id, title, body) VALUES ('absence', 'appointment', ?, ?, 'Texto')")
    .run(String(apptA), `${name} faltou`);
  db.prepare("INSERT INTO notifications (kind, ref_type, ref_id, title, body, requires_action) VALUES ('conflict', 'conflict', ?, 'Conflito', 'Texto', 1)")
    .run(String(conflictId));
  db.prepare('INSERT INTO backup_photos (rel_path, sent_at, size_bytes) VALUES (?, ?, 10)').run(`${id}/foto.jpg`, '2026-12-01T00:00:00Z');
}

beforeEach(() => {
  db = openDb(':memory:');
  db.prepare("INSERT INTO exercises (id, name) VALUES (1, 'Agachamento')").run();
  db.prepare("INSERT INTO measurement_types (id, name, unit) VALUES (1, 'Peso', 'kg')").run();
  fillStudent(1, MARCA, FONE_1, NOTA_1);
  fillStudent(2, 'Bia Vizinha', '11 92222-2222', 'nota-da-bia');
});

afterEach(() => db.close());

describe('exclusão em cascata', () => {
  it('apaga tudo do aluno e não deixa linha ligada a ele em nenhuma tabela', () => {
    const { removed } = deleteStudentForAdmin(db, { actor: ACTOR }, 1, MARCA);
    expect(removed).toMatchObject({ atendimentos: 2, marcacoes_exercicio: 1, avaliacoes: 1, avisos: 2, conflitos: 3, programacoes: 1 });

    expect(count('SELECT COUNT(*) AS n FROM students WHERE id = 1')).toBe(0);
    const studentTables = tablesOf().filter((t) => columnsOf(t).includes('student_id'));
    expect(studentTables.length).toBeGreaterThanOrEqual(8);
    for (const table of studentTables) {
      expect(count(`SELECT COUNT(*) AS n FROM ${table} WHERE student_id = 1`), table).toBe(0);
    }
    for (const table of tablesOf()) {
      const cols = columnsOf(table);
      if (cols.includes('appointment_id')) expect(count(`SELECT COUNT(*) AS n FROM ${table} WHERE appointment_id IN (10, 11)`), table).toBe(0);
      if (cols.includes('assessment_id')) expect(count(`SELECT COUNT(*) AS n FROM ${table} WHERE assessment_id = 1`), table).toBe(0);
      if (cols.includes('schedule_id')) expect(count(`SELECT COUNT(*) AS n FROM ${table} WHERE schedule_id = 1`), table).toBe(0);
    }
    expect(db.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
  });

  it('aluno sem nenhum registro também é excluído (listas de ids vazias)', () => {
    db.prepare("INSERT INTO students (id, name) VALUES (30, 'Sem Nada')").run();
    const { removed } = deleteStudentForAdmin(db, { actor: ACTOR }, 30, 'Sem Nada');
    expect(removed).toMatchObject({ atendimentos: 0, avisos: 0, conflitos: 0, programacoes: 0, avaliacoes: 0 });
    expect(count('SELECT COUNT(*) AS n FROM students WHERE id = 30')).toBe(0);
  });

  it('não toca no aluno vizinho: as linhas dele continuam idênticas', () => {
    const tabelas = tablesOf().filter((t) => columnsOf(t).includes('student_id'));
    const antes = Object.fromEntries(tabelas.map((t) => [t, db.prepare(`SELECT * FROM ${t} WHERE student_id = 2`).all()]));
    deleteStudentForAdmin(db, { actor: ACTOR }, 1, MARCA);
    for (const table of tabelas) {
      expect(db.prepare(`SELECT * FROM ${table} WHERE student_id = 2`).all(), table).toEqual(antes[table]);
    }
    // Blocos e exercícios são do sistema: continuam. Conflito e aviso do vizinho também.
    expect(count('SELECT COUNT(*) AS n FROM blocks')).toBe(2);
    expect(count('SELECT COUNT(*) AS n FROM exercises')).toBe(1);
    expect(count("SELECT COUNT(*) AS n FROM sync_conflicts WHERE entity_id IN ('20', '2')")).toBe(2);
    expect(count("SELECT COUNT(*) AS n FROM notifications WHERE ref_id = '20'")).toBe(1);
  });

  it('nenhum dado do aluno sobra no banco, inclusive na trilha (nome, notas e telefone)', () => {
    expect(dumpAll()).toContain(MARCA);
    deleteStudentForAdmin(db, { actor: ACTOR }, 1, MARCA);
    const dump = dumpAll();
    expect(dump).not.toContain(MARCA);
    expect(dump).not.toContain(NOTA_1);
    expect(dump).not.toContain(FONE_1);
    expect(dump).toContain('nota-da-bia');
  });

  it('exige o nome digitado: nome errado devolve 422 e não apaga nada', () => {
    const antes = dumpAll();
    const err = errorOf(() => deleteStudentForAdmin(db, { actor: ACTOR }, 1, 'Outro nome'));
    expect(err?.status).toBe(422);
    expect(dumpAll()).toBe(antes);
  });

  it('aluno inexistente devolve 404', () => {
    expect(errorOf(() => deleteStudentForAdmin(db, { actor: ACTOR }, 999, MARCA))?.status).toBe(404);
  });

  it('falha no meio (trilha que não grava) desfaz tudo: nenhuma linha some', () => {
    const antes = dumpAll();
    db.exec("CREATE TRIGGER falha_trilha BEFORE INSERT ON audit_log BEGIN SELECT RAISE(ABORT, 'falha de teste'); END;");
    expect(errorOf(() => deleteStudentForAdmin(db, { actor: ACTOR }, 1, MARCA))).toBeDefined();
    expect(dumpAll()).toBe(antes);
  });
});

describe('trilha de auditoria da exclusão', () => {
  it('grava aluno_excluido só com o id e as contagens, sem nome, notas nem telefone', () => {
    deleteStudentForAdmin(db, { actor: ACTOR }, 1, MARCA);
    const row = db.prepare("SELECT * FROM audit_log WHERE action = 'aluno_excluido'").get();
    expect(row).toMatchObject({ actor_user_id: 1, actor_username: 'allan', target_type: 'aluno', target_id: '1' });
    expect(row.detail).toMatch(/atendimentos: 2/);
    expect(row.detail).toMatch(/avaliacoes: 1/);
    expect(row.detail).not.toContain(MARCA);
    expect(row.detail).not.toContain('Zeca');
    expect(row.detail).not.toContain(NOTA_1);
    expect(row.detail).not.toContain(FONE_1);
  });
});

describe('fotos do aluno no disco', () => {
  let uploads;
  beforeEach(() => {
    uploads = fs.mkdtempSync(path.join(os.tmpdir(), 'rosa-fotos-'));
    for (const id of [1, 12]) {
      fs.mkdirSync(path.join(uploads, 'alunos', String(id)), { recursive: true });
      fs.writeFileSync(path.join(uploads, 'alunos', String(id), 'foto.jpg'), 'x');
    }
    db.prepare("INSERT INTO students (id, name) VALUES (12, 'Doze Vizinha')").run();
    db.prepare("INSERT INTO backup_photos (rel_path, sent_at, size_bytes) VALUES ('12/foto.jpg', '2026-12-01T00:00:00Z', 1)").run();
  });
  afterEach(() => fs.rmSync(uploads, { recursive: true, force: true }));

  it('remove só a pasta do aluno excluído (id 1 não leva a do id 12)', () => {
    const out = deleteStudentForAdmin(db, { actor: ACTOR, uploadsDir: uploads }, 1, MARCA);
    expect(out.removed.fotos).toBe(1);
    expect(out.fotos_nao_removidas).toBe(0);
    expect(fs.existsSync(path.join(uploads, 'alunos', '1'))).toBe(false);
    expect(fs.existsSync(path.join(uploads, 'alunos', '12', 'foto.jpg'))).toBe(true);
    expect(count("SELECT COUNT(*) AS n FROM backup_photos WHERE rel_path = '12/foto.jpg'")).toBe(1);
    expect(count("SELECT COUNT(*) AS n FROM backup_photos WHERE rel_path = '1/foto.jpg'")).toBe(0);
  });
});

describe('busca do superuser (lista enxuta)', () => {
  it('devolve só id, nome e ativo, e busca sem acento nem maiúsculas', () => {
    const out = listStudentsForAdmin(db, 'ZÉCA');
    expect(out.items).toEqual([{ id: 1, name: MARCA, active: true }]);
    expect(Object.keys(out.items[0]).sort()).toEqual(['active', 'id', 'name']);
  });
});
