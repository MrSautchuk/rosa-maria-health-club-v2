// Rotas novas do monitoramento (24/12/2026): ignorar e voltar a avisar erro, e aparelhos. Só o superuser (403 para
// os outros papéis); erro grave recusado com 400; ação gravada na auditoria.
import http from 'node:http';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';

const PASSWORD = 'Cafe-da-manha-2026';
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
  server = http.createServer(createApp(db));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

const call = (username, method, path, body) => fetch(`${base}/api${path}`, {
  method,
  headers: { Cookie: cookies[username], ...(body ? { 'Content-Type': 'application/json' } : {}) },
  body: body ? JSON.stringify(body) : undefined,
});

describe('POST /api/admin/monitor/ignored-errors', () => {
  it('personal e nutricionista recebem 403', async () => {
    expect((await call('rosa', 'POST', '/admin/monitor/ignored-errors', { code: 'AUTH-306' })).status).toBe(403);
    expect((await call('nut', 'POST', '/admin/monitor/ignored-errors', { code: 'AUTH-306' })).status).toBe(403);
    expect(db.prepare('SELECT COUNT(*) AS n FROM monitor_ignored_codes').get().n).toBe(0);
  });

  it('superuser ignora um código comum: 200, gravado e na auditoria', async () => {
    const res = await call('allan', 'POST', '/admin/monitor/ignored-errors', { code: 'AUTH-306' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ code: 'AUTH-306', ignored: true });
    expect(db.prepare('SELECT ignored_by FROM monitor_ignored_codes WHERE code = ?').get('AUTH-306').ignored_by).toBe('allan');
    expect(db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'erro_ignorado' AND target_id = 'AUTH-306'").get().n).toBe(1);
  });

  it('código de negócio (CAPACITY) pode ser ignorado: 200', async () => {
    const res = await call('allan', 'POST', '/admin/monitor/ignored-errors', { code: 'CAPACITY' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ code: 'CAPACITY', ignored: true });
  });

  it('erro de servidor (500 já registrado) é recusado com 400 e nada é gravado', async () => {
    db.prepare('INSERT INTO error_log (at, code, status, detail) VALUES (?, ?, ?, ?)')
      .run(new Date().toISOString(), 'ERRO-500', 500, 'x');
    const res = await call('allan', 'POST', '/admin/monitor/ignored-errors', { code: 'ERRO-500' });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/grave/);
    expect(body.code).toBe('SEVERE_ERROR');
    expect(db.prepare('SELECT COUNT(*) AS n FROM monitor_ignored_codes').get().n).toBe(0);
  });

  it('código da família 9xx do catálogo também é recusado com 400', async () => {
    expect((await call('allan', 'POST', '/admin/monitor/ignored-errors', { code: 'AUTH-901' })).status).toBe(400);
  });

  it('corpo sem código válido: 400', async () => {
    expect((await call('allan', 'POST', '/admin/monitor/ignored-errors', {})).status).toBe(400);
    expect((await call('allan', 'POST', '/admin/monitor/ignored-errors', { code: 'texto livre' })).status).toBe(400);
  });
});

describe('DELETE /api/admin/monitor/ignored-errors/:code', () => {
  it('personal recebe 403; superuser volta a avisar com 204 e grava a auditoria', async () => {
    await call('allan', 'POST', '/admin/monitor/ignored-errors', { code: 'AUTH-306' });
    expect((await call('rosa', 'DELETE', '/admin/monitor/ignored-errors/AUTH-306')).status).toBe(403);
    expect((await call('allan', 'DELETE', '/admin/monitor/ignored-errors/AUTH-306')).status).toBe(204);
    expect(db.prepare('SELECT COUNT(*) AS n FROM monitor_ignored_codes').get().n).toBe(0);
    expect(db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'erro_volta_a_avisar'").get().n).toBe(1);
  });
});

describe('GET /api/admin/monitor/devices', () => {
  it('personal e nutricionista recebem 403; superuser recebe a lista', async () => {
    expect((await call('rosa', 'GET', '/admin/monitor/devices')).status).toBe(403);
    expect((await call('nut', 'GET', '/admin/monitor/devices')).status).toBe(403);
    const res = await call('allan', 'GET', '/admin/monitor/devices');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ items: [] });
  });
});
