// Apagar tudo e restaurar a demonstração só para o superuser (decisão do Allan, 23/12/2026).
// POST /api/demo/clear e POST /api/demo/reset: personal e nutritionist recebem 403 antes do handler;
// o superuser passa. A pasta de fotos é temporária, para o teste não mexer em uploads reais.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';

const PASSWORD = 'cafe-da-manha-2026';
const ROTAS = ['/demo/clear', '/demo/reset'];

let db, server, base, uploadsDir;
const cookies = {};

beforeEach(async () => {
  auth.clearRateLimit();
  db = openDb(':memory:');
  uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rm-demo-uploads-'));
  auth.createUser(db, { username: 'allan', password: PASSWORD, name: 'Allan', roleCode: 'superuser' });
  auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa', roleCode: 'personal' });
  auth.createUser(db, { username: 'nut', password: PASSWORD, name: 'Nutri', roleCode: 'nutritionist' });
  for (const username of ['allan', 'rosa', 'nut']) {
    cookies[username] = `rm_session=${auth.login(db, { username, password: PASSWORD, ip: '127.0.0.1' }).token}`;
  }
  db.prepare('INSERT INTO students (id, name) VALUES (1, ?)').run('Aluna Real');
  server = http.createServer(createApp(db, { uploadsDir }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

const call = (username, routePath) => fetch(`${base}/api${routePath}`, {
  method: 'POST',
  headers: { Cookie: cookies[username], 'Content-Type': 'application/json' },
  body: '{}',
});

const alunos = () => db.prepare('SELECT COUNT(*) AS n FROM students').get().n;

describe('personal e nutritionist não apagam nem restauram', () => {
  it.each(ROTAS)('%s devolve 403 para personal e nutricionista', async (routePath) => {
    for (const who of ['rosa', 'nut']) {
      expect((await call(who, routePath)).status, `${who} ${routePath}`).toBe(403);
    }
  });

  it('a aluna real continua no banco depois das tentativas da Rosa', async () => {
    await call('rosa', '/demo/clear');
    await call('rosa', '/demo/reset');
    expect(alunos()).toBe(1);
  });
});

describe('superuser', () => {
  it('POST /demo/clear apaga os dados e responde 200', async () => {
    const res = await call('allan', '/demo/clear');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    expect(alunos()).toBe(0);
  });

  it('POST /demo/reset recarrega a demonstração e responde 200', async () => {
    const res = await call('allan', '/demo/reset');
    expect(res.status).toBe(200);
    expect(alunos()).toBeGreaterThan(1);
  });
});
