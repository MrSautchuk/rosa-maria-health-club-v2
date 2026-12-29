// P-04: escrita (POST, PUT, PATCH, DELETE) com Sec-Fetch-Site "cross-site" recebe 403 AUTH-306.
// Sec-Fetch-Site ausente, "same-origin", "same-site" ou "none" passa (não quebra app nativo, WebView e testes).
import http from 'node:http';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';

const PASSWORD = 'Treino-Seguro-2026!';
const LOGIN_ERRADO = '{"username":"rosa","password":"senha-errada-2026"}';
let db;
let server;
let port;

// Pedido cru (http.request) para mandar Host, Origin e Sec-Fetch-Site exatamente como o teste quer.
function send({ method = 'POST', path = '/api/auth/login', headers = {}, body = LOGIN_ERRADO }) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path, headers: { 'Content-Type': 'application/json', ...headers } }, (res) => {
      let text = '';
      res.on('data', (chunk) => { text += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body: text ? JSON.parse(text) : null }));
    });
    req.on('error', reject);
    req.end(body);
  });
}

// Login errado do mesmo jeito que o navegador faria: a resposta 401 mostra que o pedido passou da proteção.
const tentarLogin = (headers) => send({ headers: { Host: `127.0.0.1:${port}`, ...headers } });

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

describe('P-04: Sec-Fetch-Site cross-site na escrita da API', () => {
  it('POST com Sec-Fetch-Site cross-site: 403 com AUTH-306', async () => {
    const res = await tentarLogin({ 'Sec-Fetch-Site': 'cross-site' });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('AUTH-306');
    expect(res.body.error).toBe('Seu acesso não permite esta ação.');
  });

  it('cross-site em maiúsculas também é recusado', async () => {
    const res = await tentarLogin({ 'Sec-Fetch-Site': 'Cross-Site' });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('AUTH-306');
  });

  it('DELETE com cross-site é recusado antes de checar a sessão', async () => {
    const res = await send({ method: 'DELETE', path: '/api/auth/me', headers: { Host: `127.0.0.1:${port}`, 'Sec-Fetch-Site': 'cross-site' }, body: null });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('AUTH-306');
  });

  it('PUT e PATCH com cross-site são recusados', async () => {
    const put = await send({ method: 'PUT', path: '/api/auth/me', headers: { Host: `127.0.0.1:${port}`, 'Sec-Fetch-Site': 'cross-site' }, body: null });
    const patch = await send({ method: 'PATCH', path: '/api/auth/me', headers: { Host: `127.0.0.1:${port}`, 'Sec-Fetch-Site': 'cross-site' }, body: null });
    expect(put.status).toBe(403);
    expect(patch.status).toBe(403);
  });

  it('cross-site com Origin igual ao Host continua recusado', async () => {
    const res = await tentarLogin({ Origin: `http://127.0.0.1:${port}`, 'Sec-Fetch-Site': 'cross-site' });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('AUTH-306');
  });

  it('leitura (GET) com cross-site continua funcionando', async () => {
    const res = await send({ method: 'GET', path: '/api/auth/me', headers: { Host: `127.0.0.1:${port}`, 'Sec-Fetch-Site': 'cross-site' }, body: null });
    expect(res.status).toBe(200);
  });
});

describe('P-04: valores que continuam passando', () => {
  it('sem Sec-Fetch-Site (app nativo, curl, testes): passa', async () => {
    const res = await tentarLogin({});
    expect(res.status).toBe(401);
  });

  it.each(['same-origin', 'same-site', 'none'])('Sec-Fetch-Site %s: passa', async (valor) => {
    const res = await tentarLogin({ 'Sec-Fetch-Site': valor });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('AUTH-302');
  });
});

describe('M4: Origin continua valendo junto com Sec-Fetch-Site', () => {
  it('Origin de outro site sem Sec-Fetch-Site: 403 com AUTH-306', async () => {
    const res = await tentarLogin({ Origin: 'https://site-estranho.exemplo' });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('AUTH-306');
  });

  it('Origin igual ao Host com same-origin: passa', async () => {
    const res = await tentarLogin({ Origin: `http://127.0.0.1:${port}`, 'Sec-Fetch-Site': 'same-origin' });
    expect(res.status).toBe(401);
  });
});
