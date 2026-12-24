// B3: foto de aparelho só entra se a assinatura (magic bytes) bate com o tipo declarado, e /uploads
// responde com Cache-Control privado (sem "immutable" público). Pasta temporária: não toca em fotos reais.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';
import * as exercises from '../server/services/exercises.js';

const PASSWORD = 'Treino-Seguro-2026!';
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64)]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(16)]);
const FAKE_TEXT = Buffer.from('isto nao e uma imagem, e um texto qualquer');

let db;
let uploadsDir;
let server;
let baseUrl;
let exerciseId;

function statusOf(fn) {
  try {
    fn();
    return 200;
  } catch (err) {
    return err.status;
  }
}

async function loginCookie() {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: 'personal1', password: PASSWORD }),
  });
  return res.headers.get('set-cookie').split(';')[0];
}

beforeAll(async () => {
  uploadsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rosa-upload-seg-'));
  db = openDb(':memory:');
  auth.createUser(db, { username: 'personal1', password: PASSWORD, name: 'Personal Um' });
  exerciseId = exercises.createExercise(db, { name: 'Supino reto', category: 'Peito', description: '' }).id;
  server = http.createServer(createApp(db, { uploadsDir }));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(uploadsDir, { recursive: true, force: true });
});

describe('B3: assinatura da foto (magic bytes) além do Content-Type', () => {
  it('JPEG, PNG e WebP verdadeiros são aceitos', () => {
    expect(statusOf(() => exercises.setExercisePhoto(db, uploadsDir, exerciseId, JPEG, 'image/jpeg'))).toBe(200);
    expect(statusOf(() => exercises.setExercisePhoto(db, uploadsDir, exerciseId, PNG, 'image/png'))).toBe(200);
    expect(statusOf(() => exercises.setExercisePhoto(db, uploadsDir, exerciseId, WEBP, 'image/webp'))).toBe(200);
  });

  it('texto declarado como JPEG é recusado com 415 e nada é gravado', () => {
    const antes = fs.readdirSync(uploadsDir).length;
    expect(statusOf(() => exercises.setExercisePhoto(db, uploadsDir, exerciseId, FAKE_TEXT, 'image/jpeg'))).toBe(415);
    expect(fs.readdirSync(uploadsDir).length).toBe(antes);
  });

  it('PNG declarado como JPEG é recusado; WebP sem "WEBP" nos bytes 8 a 11 também', () => {
    expect(statusOf(() => exercises.setExercisePhoto(db, uploadsDir, exerciseId, PNG, 'image/jpeg'))).toBe(415);
    const riffWav = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVE'), Buffer.alloc(16)]);
    expect(statusOf(() => exercises.setExercisePhoto(db, uploadsDir, exerciseId, riffWav, 'image/webp'))).toBe(415);
  });

  it('pelo HTTP: PUT da foto com texto dentro de um JPEG declarado recebe 415', async () => {
    const cookie = await loginCookie();
    const res = await fetch(`${baseUrl}/api/exercises/${exerciseId}/photo`, {
      method: 'PUT',
      headers: { Cookie: cookie, 'Content-Type': 'image/jpeg' },
      body: FAKE_TEXT,
    });
    expect(res.status).toBe(415);
  });
});

describe('B3: /uploads com Cache-Control privado', () => {
  it('a foto sai com "private" e sem "immutable"; o ETag segue para revalidar', async () => {
    const nome = 'foto-privada.jpg';
    fs.writeFileSync(path.join(uploadsDir, nome), JPEG);
    const cookie = await loginCookie();
    const res = await fetch(`${baseUrl}/uploads/${nome}`, { headers: { Cookie: cookie } });
    expect(res.status).toBe(200);
    const cacheControl = res.headers.get('cache-control');
    expect(cacheControl).toBe('private, no-cache');
    expect(cacheControl).not.toMatch(/immutable|public/);
    expect(res.headers.get('etag')).toBeTruthy();
  });
});
