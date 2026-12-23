// GET /api/admin/monitor: só o superuser (403 para os outros papéis) e corpo com semáforo por item.
import http from 'node:http';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';

const PASSWORD = 'cafe-da-manha-2026';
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

const get = (username) => fetch(`${base}/api/admin/monitor`, { headers: { Cookie: cookies[username] } });

describe('GET /api/admin/monitor', () => {
  it('personal e nutricionista recebem 403', async () => {
    expect((await get('rosa')).status).toBe(403);
    expect((await get('nut')).status).toBe(403);
  });

  it('superuser recebe o semáforo com os sete itens', async () => {
    const res = await get('allan');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(['verde', 'amarelo', 'vermelho']).toContain(body.overall.status);
    expect(body.items.map((i) => i.id)).toEqual(['servidor', 'disco', 'backup', 'erros', 'celulares', 'sessoes', 'sincronizacao']);
    for (const item of body.items) {
      expect(['verde', 'amarelo', 'vermelho']).toContain(item.status);
      expect(typeof item.summary).toBe('string');
    }
  });
});
