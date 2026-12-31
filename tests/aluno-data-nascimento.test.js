// Data de nascimento do aluno no cadastro e na edição (decisão D4, 31/12/2026): aceita data real, não futura;
// null ou vazio limpa; o código RM-XXXX nunca muda pela edição. Teste novo, por HTTP, só com personal.
import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';
import { createStudent } from '../server/services/students.js';

const PASSWORD = 'Cafe-da-manha-2026';
let db;
let server;
let base;
let cookie;
let anaId;
let codigoAna;

const chamar = (method, path, body) => fetch(`${base}/api${path}`, {
  method,
  headers: { Cookie: cookie, 'Content-Type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
});

beforeAll(async () => {
  db = openDb(':memory:');
  auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa Maria' });
  const { token } = auth.login(db, { username: 'rosa', password: PASSWORD, ip: '127.0.0.1' });
  cookie = `rm_session=${token}`;
  const ana = createStudent(db, { name: 'Ana Souza', birth_date: '1990-03-15' });
  anaId = ana.id;
  codigoAna = ana.internal_code;
  server = http.createServer(createApp(db));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

describe('cadastro com data de nascimento', () => {
  it('cria com data válida e devolve a data', async () => {
    const res = await chamar('POST', '/students', { name: 'Bia', birth_date: '1985-07-20' });
    expect(res.status).toBe(200);
    expect((await res.json()).birth_date).toBe('1985-07-20');
  });

  it('cria sem data (campo opcional)', async () => {
    const body = await (await chamar('POST', '/students', { name: 'Caio' })).json();
    expect(body.birth_date).toBeNull();
  });

  it('data que não existe (30/02) responde 422 com o campo', async () => {
    const res = await chamar('POST', '/students', { name: 'Dani', birth_date: '2026-02-30' });
    expect(res.status).toBe(422);
    expect((await res.json()).errors.birth_date).toBeTruthy();
  });

  it('data futura responde 422', async () => {
    const res = await chamar('POST', '/students', { name: 'Eva', birth_date: '2999-01-01' });
    expect(res.status).toBe(422);
    expect((await res.json()).errors.birth_date).toMatch(/futuro/);
  });
});

describe('edição com data de nascimento', () => {
  it('troca a data e devolve a nova', async () => {
    const body = await (await chamar('PUT', `/students/${anaId}`, { name: 'Ana Souza', birth_date: '1991-04-16' })).json();
    expect(body.birth_date).toBe('1991-04-16');
  });

  it('null limpa a data', async () => {
    const body = await (await chamar('PUT', `/students/${anaId}`, { name: 'Ana Souza', birth_date: null })).json();
    expect(body.birth_date).toBeNull();
  });

  it('data vazia também limpa', async () => {
    await chamar('PUT', `/students/${anaId}`, { name: 'Ana Souza', birth_date: '1990-03-15' });
    const body = await (await chamar('PUT', `/students/${anaId}`, { name: 'Ana Souza', birth_date: '' })).json();
    expect(body.birth_date).toBeNull();
  });

  it('data real mas futura responde 422 e nada muda', async () => {
    await chamar('PUT', `/students/${anaId}`, { name: 'Ana Souza', birth_date: '1990-03-15' });
    const res = await chamar('PUT', `/students/${anaId}`, { name: 'Ana Souza', birth_date: '2999-12-31' });
    expect(res.status).toBe(422);
    const atual = db.prepare('SELECT birth_date FROM students WHERE id = ?').get(anaId);
    expect(atual.birth_date).toBe('1990-03-15');
  });

  it('o código RM-XXXX não muda, mesmo se vier no corpo', async () => {
    const body = await (await chamar('PUT', `/students/${anaId}`, {
      name: 'Ana Souza', internal_code: 'RM-9999', birth_date: '1990-03-15',
    })).json();
    expect(body.internal_code).toBe(codigoAna);
  });
});
