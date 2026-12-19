// Teste do acesso às fotos em /uploads: só o papel personal baixa. Sem sessão, 401 (AUTH-301);
// nutricionista e superuser, 403 (AUTH-306), também com variações de caminho. Usa pasta temporária.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';

// Senha forte só para teste (passa na regra).
const PASSWORD = 'Treino-Seguro-2026!';
const PHOTO_NAME = 'foto-teste.jpg';
const PHOTO_CONTENT = 'conteudo-da-foto';

let db;
let uploadsDir;
let server;
let baseUrl;

async function loginCookie(username) {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password: PASSWORD }),
  });
  return res.headers.get('set-cookie').split(';')[0];
}

function photo(cookie, urlPath, method = 'GET') {
  return fetch(`${baseUrl}${urlPath}`, { method, headers: cookie ? { Cookie: cookie } : {} });
}

beforeAll(async () => {
  uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rosa-uploads-teste-'));
  fs.writeFileSync(path.join(uploadsDir, PHOTO_NAME), PHOTO_CONTENT);

  db = openDb(':memory:');
  auth.createUser(db, { username: 'personal1', password: PASSWORD, name: 'Personal Um' });
  auth.createUser(db, { username: 'nutri1', password: PASSWORD, name: 'Nutri Um', roleCode: 'nutritionist' });
  auth.createUser(db, { username: 'super1', password: PASSWORD, name: 'Super Um', roleCode: 'superuser' });

  server = http.createServer(createApp(db, { uploadsDir }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

describe('fotos em /uploads (só personal)', () => {
  it('personal baixa a foto com sessão', async () => {
    const cookie = await loginCookie('personal1');
    const res = await photo(cookie, `/uploads/${PHOTO_NAME}`);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe(PHOTO_CONTENT);
  });

  it('nutricionista e superuser recebem 403 AUTH-306 mesmo com o arquivo existindo', async () => {
    for (const username of ['nutri1', 'super1']) {
      const cookie = await loginCookie(username);
      const res = await photo(cookie, `/uploads/${PHOTO_NAME}`);
      expect(res.status).toBe(403);
      expect((await res.json()).code).toBe('AUTH-306');
    }
  });

  it('nutricionista não passa por variação de caminho (maiúsculas, codificação, HEAD)', async () => {
    const cookie = await loginCookie('nutri1');
    const variations = [
      [`/UPLOADS/${PHOTO_NAME}`, 'GET'],
      [`/Uploads/${PHOTO_NAME}`, 'GET'],
      [`/uploads/%66oto-teste.jpg`, 'GET'],
      [`/uploads/${PHOTO_NAME}`, 'HEAD'],
    ];
    for (const [urlPath, method] of variations) {
      const res = await photo(cookie, urlPath, method);
      expect(res.status, `${method} ${urlPath}`).toBe(403);
    }
  });

  it('sem sessão recebe 401 AUTH-301', async () => {
    const res = await photo(null, `/uploads/${PHOTO_NAME}`);
    expect(res.status).toBe(401);
    expect((await res.json()).code).toBe('AUTH-301');
  });
});
