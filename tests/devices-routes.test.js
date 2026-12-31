// Rotas HTTP dos celulares (ADR-0011, RF-13): status, corpo e papel. Banco em memória, servidor em porta livre.
import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';
import { rolesForRoute } from '../shared/domain/permissions.js';

const PASSWORD = 'Cafe-da-manha-2026';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let db;
let server;
let base;
let cookie;
let nutriCookie;

async function call(method, routePath, { body, as = cookie } = {}) {
  return fetch(`${base}/api${routePath}`, {
    method,
    headers: { Cookie: as, ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeAll(async () => {
  db = openDb(':memory:');
  auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa Maria' });
  auth.createUser(db, { username: 'nut', password: PASSWORD, name: 'Nutri', roleCode: 'nutritionist' });
  cookie = `rm_session=${auth.login(db, { username: 'rosa', password: PASSWORD, ip: '127.0.0.1' }).token}`;
  nutriCookie = `rm_session=${auth.login(db, { username: 'nut', password: PASSWORD, ip: '127.0.0.1' }).token}`;
  server = http.createServer(createApp(db));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

describe('rotas de celulares na API', () => {
  it('o app registra as quatro rotas literais', () => {
    const src = fs.readFileSync(path.join(ROOT, 'server/app.js'), 'utf8');
    expect(src).toContain("api.get('/devices'");
    expect(src).toContain("api.post('/devices'");
    expect(src).toContain("api.patch('/devices/:deviceId'");
    expect(src).toContain("api.delete('/devices/:deviceId'");
  });

  it('só o papel personal (RN-S4); as rotas estão na tabela de permissões', () => {
    for (const [method, p] of [['GET', '/devices'], ['POST', '/devices'], ['PATCH', '/devices/1'], ['DELETE', '/devices/1']]) {
      expect(rolesForRoute(method, p)).toEqual(['personal']);
    }
  });

  it('nutricionista recebe 403 em todas', async () => {
    const res = await call('GET', '/devices', { as: nutriCookie });
    expect(res.status).toBe(403);
  });

  it('sem sessão: 401', async () => {
    const res = await fetch(`${base}/api/devices`);
    expect(res.status).toBe(401);
  });

  it('fluxo completo: registra, lista, renomeia, revoga', async () => {
    const created = await call('POST', '/devices', { body: { platform: 'android' } });
    expect(created.status).toBe(201);
    const made = await created.json();
    expect(made.name).toBe('Android');
    expect(made.device_token).toHaveLength(43);

    const list = await (await call('GET', '/devices')).json();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: made.device_id, name: 'Android', stale: false, revoked_at: null });
    expect(list[0]).not.toHaveProperty('token_hash');

    const renamed = await call('PATCH', `/devices/${made.device_id}`, { body: { name: ' Celular da Rosa ' } });
    expect(renamed.status).toBe(200);
    expect((await renamed.json()).name).toBe('Celular da Rosa');

    const bad = await call('PATCH', `/devices/${made.device_id}`, { body: { name: '' } });
    expect(bad.status).toBe(422);
    expect((await bad.json()).errors).toHaveProperty('name');

    const removed = await call('DELETE', `/devices/${made.device_id}`);
    expect(removed.status).toBe(204);
    expect(await (await call('GET', '/devices')).json()).toEqual([]);
    expect((await call('PATCH', `/devices/${made.device_id}`, { body: { name: 'Outro' } })).status).toBe(404);
    expect((await call('DELETE', `/devices/${made.device_id}`)).status).toBe(404);
  });

  it('platform inválido no registro: 422 com errors.platform', async () => {
    const res = await call('POST', '/devices', { body: { platform: 'nokia' } });
    expect(res.status).toBe(422);
    expect((await res.json()).errors).toHaveProperty('platform');
  });
});
