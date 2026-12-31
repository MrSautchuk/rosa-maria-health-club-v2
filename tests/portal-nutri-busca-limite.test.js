// Limite da busca da nutricionista (decisão D3, 31/12/2026): a busca pede 31 alunos, devolve 30 e diz em has_more
// se há mais. Teste novo; o arquivo portal-nutri-busca.test.js (travado) não foi alterado.
import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';
import { createStudent } from '../server/services/students.js';
import { searchStudents } from '../server/services/nutritionist-students.js';

const PASSWORD = 'Cafe-da-manha-2026';
let db;
let server;
let base;
let cookie;

const criarAlunos = (quantidade) => {
  for (let n = 1; n <= quantidade; n += 1) createStudent(db, { name: `Aluno ${String(n).padStart(2, '0')}` });
};

beforeAll(async () => {
  db = openDb(':memory:');
  auth.createUser(db, { username: 'nut', password: PASSWORD, name: 'Nutri Ana', roleCode: 'nutritionist' });
  const { token } = auth.login(db, { username: 'nut', password: PASSWORD, ip: '127.0.0.1' });
  cookie = `rm_session=${token}`;
  server = http.createServer(createApp(db));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

describe('has_more na busca direta (serviço)', () => {
  it('sem alunos: lista vazia e has_more false', () => {
    expect(searchStudents(db, undefined)).toEqual({ items: [], has_more: false });
  });

  it('com 30 alunos: devolve 30 e has_more false', () => {
    criarAlunos(30);
    const body = searchStudents(db, undefined);
    expect(body.items).toHaveLength(30);
    expect(body.has_more).toBe(false);
  });

  it('com 31 alunos: devolve 30 e has_more true', () => {
    createStudent(db, { name: 'Aluno 31' });
    const body = searchStudents(db, undefined);
    expect(body.items).toHaveLength(30);
    expect(body.has_more).toBe(true);
    expect(body.items[29].name).toBe('Aluno 30');
  });

  it('com termo: has_more vale só para os casos que batem', () => {
    expect(searchStudents(db, 'Aluno 3')).toMatchObject({ has_more: false });
    expect(searchStudents(db, 'Aluno')).toMatchObject({ has_more: true });
  });
});

describe('has_more na rota GET /api/nutritionist/students', () => {
  it('o corpo traz items e has_more', async () => {
    const res = await fetch(`${base}/api/nutritionist/students`, { headers: { Cookie: cookie } });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Object.keys(body).sort()).toEqual(['has_more', 'items']);
    expect(body.items).toHaveLength(30);
    expect(body.has_more).toBe(true);
  });
});
