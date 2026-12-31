// P-03: toda resposta da API sai com Cache-Control: no-store (dado de aluno não pode ficar em cache).
// Testa respostas de sucesso, de erro de autenticação e de recusa pela proteção de origem.
import http from 'node:http';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';

const PASSWORD = 'Treino-Seguro-2026!';
let db;
let server;
let port;

// Pedido cru (http.request) para ler os cabeçalhos da resposta.
function send({ method = 'GET', path = '/api/health', headers = {}, body = null }) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path, headers: { 'Content-Type': 'application/json', ...headers } }, (res) => {
      let text = '';
      res.on('data', (chunk) => { text += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: text ? JSON.parse(text) : null }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

beforeEach(async () => {
  auth.clearRateLimit();
  db = openDb(':memory:');
  auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa', roleCode: 'personal' });
  server = http.createServer(createApp(db, {}));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
});

describe('P-03: Cache-Control na API', () => {
  it('resposta de sucesso da API (GET /api/health) sai com no-store', async () => {
    const res = await send({ path: '/api/health' });
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('resposta sem sessão (GET /api/auth/me) sai com no-store', async () => {
    const res = await send({ path: '/api/auth/me' });
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('erro de login (401) sai com no-store', async () => {
    const res = await send({
      method: 'POST',
      path: '/api/auth/login',
      headers: { Host: `127.0.0.1:${port}` },
      body: '{"username":"rosa","password":"senha-errada-2026"}',
    });
    expect(res.status).toBe(401);
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('recusa de origem (403 AUTH-306) sai com no-store', async () => {
    const res = await send({
      method: 'POST',
      path: '/api/auth/login',
      headers: { Host: `127.0.0.1:${port}`, Origin: 'https://site-estranho.exemplo' },
      body: '{"username":"rosa","password":"senha-errada-2026"}',
    });
    expect(res.status).toBe(403);
    expect(res.headers['cache-control']).toBe('no-store');
  });
});
