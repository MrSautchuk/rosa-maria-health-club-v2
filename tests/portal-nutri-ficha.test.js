// Ficha de saúde somente leitura da nutricionista (portal, F1, decisões D3 e D14 de 31/12/2026): mostra identificação,
// avaliações com medidas, anamnese/PAR-Q e restrições; não mostra notas livres da personal. Cada leitura grava na
// trilha só o id do aluno. Personal e superuser recebem 403; sem sessão, 401. Banco em memória; servidor em porta livre.
import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';
import { createStudent } from '../server/services/students.js';
import { createAssessment } from '../server/services/assessments.js';
import { createRestriction } from '../server/services/health.js';

const PASSWORD = 'Cafe-da-manha-2026';
// Textos que a personal escreveu: nenhum pode aparecer na ficha nem na trilha.
const NOTAS = ['NOTA-ALUNO-SECRETA', 'NOTA-AVALIACAO-SECRETA', 'NOTA-RESTRICAO-SECRETA'];
let db;
let server;
let base;
let anaId;
let pesoId;
const cookies = {};

async function ficha(role, id) {
  const headers = role ? { Cookie: cookies[role] } : {};
  return fetch(`${base}/api/nutritionist/students/${id}/health`, { headers });
}

const linhasDeAuditoria = () => db.prepare(
  "SELECT * FROM audit_log WHERE action = 'nutricionista_leu_ficha' ORDER BY id",
).all();

beforeAll(async () => {
  db = openDb(':memory:');
  auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa Maria' });
  auth.createUser(db, { username: 'nut', password: PASSWORD, name: 'Nutri Ana', roleCode: 'nutritionist' });
  auth.createUser(db, { username: 'allan', password: PASSWORD, name: 'Allan', roleCode: 'superuser' });
  for (const [role, username] of [['personal', 'rosa'], ['nutritionist', 'nut'], ['superuser', 'allan']]) {
    const { token } = auth.login(db, { username, password: PASSWORD, ip: '127.0.0.1' });
    cookies[role] = `rm_session=${token}`;
  }
  const ana = createStudent(db, {
    name: 'Ana Souza', phone: '11 3000-1111', birth_date: '1990-03-15', notes: NOTAS[0],
  });
  anaId = ana.id;
  db.prepare('UPDATE students SET extra = ? WHERE id = ?')
    .run(JSON.stringify({ anamnesis: { parq: { heart: true }, goals: 'Ganhar massa' } }), anaId);
  db.prepare(`INSERT INTO measurement_types (name, unit, position) VALUES ('Peso', 'kg', 1)`).run();
  pesoId = db.prepare(`SELECT id FROM measurement_types WHERE name = 'Peso'`).get().id;
  createAssessment(db, anaId, { date: '2026-12-01', values: { [pesoId]: '70,5' }, notes: NOTAS[1] });
  createRestriction(db, anaId, { title: 'Joelho direito', region: 'Joelho', severity: 'alta', notes: NOTAS[2] });
  createStudent(db, { name: 'Bia Lima' });
  server = http.createServer(createApp(db));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

describe('conteúdo da ficha (somente leitura)', () => {
  it('traz identificação, avaliações com medidas, anamnese e restrições', async () => {
    const res = await ficha('nutritionist', anaId);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.student).toEqual({
      id: anaId, internal_code: 'RM-0001', name: 'Ana Souza', phone: '11 3000-1111', birth_date: '1990-03-15', active: true,
    });
    expect(body.assessments).toHaveLength(1);
    expect(body.assessments[0].values[pesoId]).toBe(70.5);
    expect(body.measurement_types).toContainEqual({ id: pesoId, name: 'Peso', unit: 'kg', active: true });
    expect(body.anamnesis.parq.heart).toBe(true);
    expect(body.anamnesis.parq_alert).toBe(true);
    expect(body.anamnesis.goals).toBe('Ganhar massa');
    expect(body.parq_questions.length).toBeGreaterThan(0);
    expect(body.restrictions).toHaveLength(1);
    expect(body.restrictions[0].title).toBe('Joelho direito');
  });

  it('não traz notas livres, fotos, treinos nem agenda (só as chaves da lista)', async () => {
    const body = await (await ficha('nutritionist', anaId)).json();
    expect(Object.keys(body).sort()).toEqual([
      'anamnesis', 'anamnesis_schema', 'assessments', 'measurement_types', 'parq_questions', 'restrictions', 'student',
    ]);
    expect(Object.keys(body.assessments[0]).sort()).toEqual(['date', 'id', 'values']);
    expect(Object.keys(body.restrictions[0])).not.toContain('notes');
    expect(Object.keys(body.student)).not.toContain('notes');
    expect(Object.keys(body.student)).not.toContain('extra');
  });

  it('nenhuma nota da personal aparece na resposta', async () => {
    const texto = await (await ficha('nutritionist', anaId)).text();
    for (const nota of NOTAS) expect(texto).not.toContain(nota);
  });

  it('aluno sem dados devolve a ficha vazia, sem erro', async () => {
    const bia = db.prepare(`SELECT id FROM students WHERE name = 'Bia Lima'`).get().id;
    const body = await (await ficha('nutritionist', bia)).json();
    expect(body.assessments).toEqual([]);
    expect(body.restrictions).toEqual([]);
  });
});

describe('papéis e não encontrado', () => {
  it('personal e superuser recebem 403 AUTH-306, sem sessão recebe 401', async () => {
    for (const role of ['personal', 'superuser']) {
      const res = await ficha(role, anaId);
      expect(res.status, role).toBe(403);
      expect((await res.json()).code).toBe('AUTH-306');
    }
    expect((await ficha(null, anaId)).status).toBe(401);
  });

  it('aluno inexistente responde 404 (e não grava auditoria)', async () => {
    const antes = linhasDeAuditoria().length;
    const res = await ficha('nutritionist', 99999);
    expect(res.status).toBe(404);
    expect(linhasDeAuditoria().length).toBe(antes);
  });
});

describe('auditoria da leitura', () => {
  it('cada leitura grava uma linha com o id do aluno e nenhum valor', async () => {
    const antes = linhasDeAuditoria().length;
    expect((await ficha('nutritionist', anaId)).status).toBe(200);
    expect((await ficha('nutritionist', anaId)).status).toBe(200);
    const novas = linhasDeAuditoria().slice(antes);
    expect(novas).toHaveLength(2);
    for (const linha of novas) {
      expect(linha.target_type).toBe('aluno');
      expect(linha.target_id).toBe(String(anaId));
      expect(linha.actor_role).toBe('nutritionist');
      expect(linha.detail).toBe('');
      const todo = JSON.stringify(linha);
      expect(todo).not.toContain('Souza');
      expect(todo).not.toContain('70.5');
      expect(todo).not.toContain('Joelho');
      for (const nota of NOTAS) expect(todo).not.toContain(nota);
    }
  });

  it('a tentativa recusada (403) não grava leitura na trilha', async () => {
    const antes = linhasDeAuditoria().length;
    await ficha('personal', anaId);
    expect(linhasDeAuditoria().length).toBe(antes);
  });
});
