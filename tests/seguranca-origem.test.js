// M4: escrita (POST, PUT, PATCH, DELETE) de outra origem recebe 403 AUTH-306 na API. Sem Origin passa
// (celular, curl, testes). Desenvolvimento pelo Vite (Origin e Host iguais) continua funcionando.
// Atrás do Caddy (TRUST_PROXY=1), o host público vem em X-Forwarded-Host.
import http from 'node:http';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';

const PASSWORD = 'Treino-Seguro-2026!';
let db;
let server;
let port;
let savedTrustProxy;

// Pedido cru (http.request) para poder mandar Host e Origin exatamente como o teste quer.
function send({ method = 'POST', path = '/api/auth/login', headers = {} }) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path, headers: { 'Content-Type': 'application/json', ...headers } }, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => resolve({ status: res.statusCode, body: body ? JSON.parse(body) : null }));
    });
    req.on('error', reject);
    req.end('{"username":"rosa","password":"senha-errada-2026"}');
  });
}

// Login errado do mesmo jeito que o navegador faria: a resposta 401 mostra que o pedido passou da proteção.
const tentarLogin = (headers) => send({ headers: { Host: `127.0.0.1:${port}`, ...headers } });

async function iniciar(trustProxy) {
  if (trustProxy) process.env.TRUST_PROXY = '1';
  else delete process.env.TRUST_PROXY;
  db = openDb(':memory:');
  auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa', roleCode: 'personal' });
  server = http.createServer(createApp(db, {}));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  port = server.address().port;
}

beforeEach(() => {
  auth.clearRateLimit();
  savedTrustProxy = process.env.TRUST_PROXY;
});

afterEach(async () => {
  if (savedTrustProxy === undefined) delete process.env.TRUST_PROXY;
  else process.env.TRUST_PROXY = savedTrustProxy;
  await new Promise((resolve) => server.close(resolve));
});

describe('M4: origem de escrita na API (sem TRUST_PROXY)', () => {
  beforeEach(async () => iniciar(false));

  it('Origin de outro site: 403 com AUTH-306', async () => {
    const res = await tentarLogin({ Origin: 'https://site-estranho.exemplo' });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('AUTH-306');
  });

  it('Origin igual ao Host (o próprio site): passa', async () => {
    const res = await tentarLogin({ Origin: `http://127.0.0.1:${port}` });
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('AUTH-302');
  });

  it('Origin "null" (página sem origem) é recusado', async () => {
    const res = await tentarLogin({ Origin: 'null' });
    expect(res.status).toBe(403);
  });

  it('sem Origin (celular, curl, testes): passa', async () => {
    const res = await tentarLogin({});
    expect(res.status).toBe(401);
  });

  it('desenvolvimento pelo Vite: Origin localhost:5173 com Host localhost:5173 passa', async () => {
    const res = await tentarLogin({ Host: 'localhost:5173', Origin: 'http://localhost:5173' });
    expect(res.status).toBe(401);
  });

  it('Host reescrito pelo proxy (Origin 5173, Host 3100) é recusado: por isso o Vite usa changeOrigin false', async () => {
    const res = await tentarLogin({ Host: 'localhost:3100', Origin: 'http://localhost:5173' });
    expect(res.status).toBe(403);
  });

  it('leitura (GET) com Origin de outro site continua funcionando', async () => {
    const res = await send({ method: 'GET', path: '/api/auth/me', headers: { Host: `127.0.0.1:${port}`, Origin: 'https://site-estranho.exemplo' } });
    expect(res.status).toBe(200);
  });

  it('X-Forwarded-Host é ignorado sem TRUST_PROXY', async () => {
    const res = await tentarLogin({ Origin: 'https://rosa.exemplo', 'X-Forwarded-Host': 'rosa.exemplo' });
    expect(res.status).toBe(403);
  });
});

describe('M4: origem atrás do proxy (TRUST_PROXY=1)', () => {
  beforeEach(async () => iniciar(true));

  it('Origin igual ao X-Forwarded-Host (domínio público do Caddy): passa', async () => {
    const res = await tentarLogin({ Origin: 'https://rosa.exemplo', 'X-Forwarded-Host': 'rosa.exemplo' });
    expect(res.status).toBe(401);
  });

  it('Origin de outro site continua recusado mesmo atrás do proxy', async () => {
    const res = await tentarLogin({ Origin: 'https://site-estranho.exemplo', 'X-Forwarded-Host': 'rosa.exemplo' });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('AUTH-306');
  });
});
