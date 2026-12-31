// Rotas de exclusão de aluno pelo HTTP (decisão do Allan, 22/12/2026): só o superuser lista e exclui.
// Personal e nutricionista recebem 403 antes de qualquer handler; o superuser exclui com o nome digitado.
import http from 'node:http';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';

const PASSWORD = 'Cafe-da-manha-2026';
const NOME = 'Aluno Para Excluir';

let db, server, base;
const cookies = {};

beforeEach(async () => {
  auth.clearRateLimit();
  db = openDb(':memory:');
  auth.createUser(db, { username: 'allan', password: PASSWORD, name: 'Allan', roleCode: 'superuser' });
  auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa', roleCode: 'personal' });
  auth.createUser(db, { username: 'nut', password: PASSWORD, name: 'Nutri', roleCode: 'nutritionist' });
  for (const username of ['allan', 'rosa', 'nut']) {
    cookies[username] = `rm_session=${auth.login(db, { username, password: PASSWORD, ip: '127.0.0.1' }).token}`;
  }
  db.prepare('INSERT INTO students (id, name) VALUES (1, ?)').run(NOME);
  server = http.createServer(createApp(db));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

const call = (username, method, routePath, body) => fetch(`${base}/api${routePath}`, {
  method,
  headers: { Cookie: cookies[username], 'Content-Type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
});

describe('papéis que não são superuser', () => {
  it('personal e nutricionista recebem 403 em listar e excluir aluno', async () => {
    for (const who of ['rosa', 'nut']) {
      expect((await call(who, 'GET', '/admin/students')).status, who).toBe(403);
      expect((await call(who, 'DELETE', '/admin/students/1', { confirmacao: NOME })).status, who).toBe(403);
    }
    expect(db.prepare('SELECT COUNT(*) AS n FROM students WHERE id = 1').get().n).toBe(1);
  });
});

describe('superuser', () => {
  it('lista enxuta com busca', async () => {
    const res = await call('allan', 'GET', '/admin/students?busca=aluno');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.items).toEqual([{ id: 1, name: NOME, active: true }]);
  });

  it('nome errado devolve 422 e não apaga', async () => {
    const res = await call('allan', 'DELETE', '/admin/students/1', { confirmacao: 'outro' });
    expect(res.status).toBe(422);
    expect(db.prepare('SELECT COUNT(*) AS n FROM students WHERE id = 1').get().n).toBe(1);
  });

  it('nome certo (sem diferença de acento e maiúscula) exclui e devolve as contagens', async () => {
    const res = await call('allan', 'DELETE', '/admin/students/1', { confirmacao: 'aluno para excluir' });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ deleted: true, fotos_nao_removidas: 0 });
    expect(body.removed).toHaveProperty('atendimentos');
    expect(JSON.stringify(body)).not.toContain(NOME);
    expect(db.prepare('SELECT COUNT(*) AS n FROM students WHERE id = 1').get().n).toBe(0);
  });

  it('aluno inexistente devolve 404', async () => {
    const res = await call('allan', 'DELETE', '/admin/students/999', { confirmacao: NOME });
    expect(res.status).toBe(404);
  });
});
