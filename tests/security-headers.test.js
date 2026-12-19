// Testes dos cabeçalhos de segurança: API, página estática, resposta de erro e HSTS só em HTTPS.
import http from 'node:http';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeAll, afterAll, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import { securityHeaders } from '../server/middleware/security-headers.js';

const EXPECTED_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

// Cabeçalhos que toda resposta precisa ter, em HTTP ou HTTPS.
function expectCommonHeaders(res) {
  expect(res.headers.get('content-security-policy')).toBe(EXPECTED_CSP);
  expect(res.headers.get('x-content-type-options')).toBe('nosniff');
  expect(res.headers.get('referrer-policy')).toBe('same-origin');
  expect(res.headers.get('permissions-policy')).toBe('camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  expect(res.headers.get('cross-origin-opener-policy')).toBe('same-origin');
}

let db;
let distDir;
let server;
let baseUrl;

beforeAll(() => {
  distDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rosa-sec-headers-'));
  fs.writeFileSync(path.join(distDir, 'index.html'), '<!doctype html><title>Teste</title>');
});

afterAll(() => {
  fs.rmSync(distDir, { recursive: true, force: true });
});

beforeEach(async () => {
  db = openDb(':memory:');
  server = http.createServer(createApp(db, { distDir }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  try { db.close(); } catch { /* já fechado */ }
});

describe('cabeçalhos de segurança em HTTP', () => {
  it('aparecem numa rota de API pública', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.status).toBe(200);
    expectCommonHeaders(res);
  });

  it('aparecem numa rota protegida que responde 401', async () => {
    const res = await fetch(`${baseUrl}/api/dashboard`);
    expect(res.status).toBe(401);
    expectCommonHeaders(res);
  });

  it('aparecem numa página estática (index.html do build)', async () => {
    const res = await fetch(`${baseUrl}/`);
    expect(res.status).toBe(200);
    expectCommonHeaders(res);
  });

  it('aparecem numa resposta de erro da API (link de anamnese inexistente)', async () => {
    // Rota pública que responde erro de propósito; rotas desconhecidas exigem login antes do 404
    const res = await fetch(`${baseUrl}/api/public/anamnesis/token-que-nao-existe`);
    expect(res.status).toBeGreaterThanOrEqual(400);
    expectCommonHeaders(res);
  });

  it('não envia HSTS em HTTP', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.headers.get('strict-transport-security')).toBeNull();
  });

  it('não expõe a assinatura do Express', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    expect(res.headers.get('x-powered-by')).toBeNull();
  });
});

describe('HSTS só em HTTPS', () => {
  it('é enviado quando o proxy informa que a conexão original é HTTPS', async () => {
    const res = await fetch(`${baseUrl}/api/health`, { headers: { 'X-Forwarded-Proto': 'https' } });
    expect(res.status).toBe(200);
    expect(res.headers.get('strict-transport-security')).toBe('max-age=31536000');
    expectCommonHeaders(res);
  });
});

describe('middleware securityHeaders (isolado)', () => {
  const runMiddleware = (req) => {
    const headers = {};
    // Imita res.set do Express: aceita objeto ou (nome, valor)
    const res = {
      set: (nameOrValues, value) => (typeof nameOrValues === 'string'
        ? Object.assign(headers, { [nameOrValues]: value })
        : Object.assign(headers, nameOrValues)),
    };
    let called = false;
    securityHeaders()(req, res, () => { called = true; });
    return { headers, called };
  };

  it('chama next e define a CSP quando a conexão é HTTP', () => {
    const { headers, called } = runMiddleware({ headers: {}, socket: {} });
    expect(called).toBe(true);
    expect(headers['Content-Security-Policy']).toBe(EXPECTED_CSP);
    expect(headers).not.toHaveProperty('Strict-Transport-Security');
  });

  it('define HSTS quando req.secure é verdadeiro', () => {
    const { headers } = runMiddleware({ headers: {}, socket: {}, secure: true });
    expect(headers['Strict-Transport-Security']).toBe('max-age=31536000');
  });
});
