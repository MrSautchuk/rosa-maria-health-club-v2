// Testes do papel de acesso (RN-S4): coluna users.role_code, criação de usuário com papel,
// sessão e /auth/me devolvendo o papel, e migração de um banco antigo (a Rosa não pode ser trancada fora).
import http from 'node:http';
import { createRequire } from 'node:module';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';

let db;

beforeEach(() => {
  auth.clearRateLimit();
  db = openDb(':memory:');
});

describe('papel de acesso (role_code)', () => {
  it('usuário criado sem papel entra como personal', () => {
    const created = auth.createUser(db, { username: 'rosa', password: 'cafe-da-manha-2026', name: 'Rosa Maria' });
    expect(created.role_code).toBe('personal');
  });

  it('aceita nutritionist e superuser, e guarda o texto de exibição em role', () => {
    const nut = auth.createUser(db, { username: 'nut', password: 'cafe-da-manha-2026', name: 'Nutri', role: 'Nutricionista', roleCode: 'nutritionist' });
    const sup = auth.createUser(db, { username: 'allan', password: 'cafe-da-manha-2026', name: 'Allan', roleCode: 'superuser' });
    expect(nut.role_code).toBe('nutritionist');
    expect(nut.role).toBe('Nutricionista');
    expect(sup.role_code).toBe('superuser');
    expect(sup.role).toBe('Personal Trainer');
  });

  it('recusa papel fora da lista com 422 no campo role_code', () => {
    const err = (() => {
      try {
        auth.createUser(db, { username: 'xadrez', password: 'cafe-da-manha-2026', name: 'X', roleCode: 'admin' });
      } catch (e) { return e; }
    })();
    expect(err.status).toBe(422);
    expect(err.extra.errors).toHaveProperty('role_code');
  });

  it('a sessão e o login devolvem role_code, e a listagem também', () => {
    auth.createUser(db, { username: 'nut', password: 'cafe-da-manha-2026', name: 'Nutri', roleCode: 'nutritionist' });
    const logged = auth.login(db, { username: 'nut', password: 'cafe-da-manha-2026' });
    expect(logged.user.role_code).toBe('nutritionist');
    expect(auth.authenticateSession(db, logged.token).user.role_code).toBe('nutritionist');
    expect(auth.listUsers(db)[0].role_code).toBe('nutritionist');
  });

  it('GET /api/auth/me devolve role_code da sessão', async () => {
    auth.createUser(db, { username: 'rosa', password: 'cafe-da-manha-2026', name: 'Rosa Maria' });
    const server = http.createServer(createApp(db));
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
      const login = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'rosa', password: 'cafe-da-manha-2026' }),
      });
      const cookie = login.headers.get('set-cookie').split(';')[0];
      const me = await (await fetch(`${base}/api/auth/me`, { headers: { Cookie: cookie } })).json();
      expect(me.user.role_code).toBe('personal');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });
});

describe('migração de banco antigo (antes do role_code)', () => {
  let dir;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rosa-migracao-'));
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  // Banco como era antes: users sem role_code, com a conta da Rosa como 'Personal Trainer'.
  function createLegacyDb(file) {
    const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');
    const legacy = new DatabaseSync(file);
    legacy.exec(`
      CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE users (
        id INTEGER PRIMARY KEY,
        username TEXT NOT NULL UNIQUE COLLATE NOCASE,
        name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'Personal Trainer',
        password_hash TEXT NOT NULL,
        active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      );
      CREATE TABLE sessions (
        id INTEGER PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        last_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
        expires_at TEXT NOT NULL,
        revoked_at TEXT
      );
    `);
    legacy.prepare('INSERT INTO users (username, name, role, password_hash) VALUES (?, ?, ?, ?)')
      .run('rosa', 'Rosa Maria', 'Personal Trainer', auth.hashPassword('senha-antiga-2026'));
    legacy.close();
  }

  it('a Rosa entra no banco antigo e vira role_code personal, sem perder o texto de exibição', () => {
    const file = path.join(dir, 'rosa.db');
    createLegacyDb(file);

    const migrated = openDb(file);
    try {
      const logged = auth.login(migrated, { username: 'rosa', password: 'senha-antiga-2026' });
      expect(logged.user.role_code).toBe('personal');
      const row = auth.listUsers(migrated)[0];
      expect(row.role).toBe('Personal Trainer');
      expect(row.role_code).toBe('personal');
    } finally {
      migrated.close();
    }
  });

  it('abrir o banco de novo não muda nada (migração idempotente)', () => {
    const file = path.join(dir, 'rosa.db');
    createLegacyDb(file);
    openDb(file).close();

    const again = openDb(file);
    try {
      expect(auth.listUsers(again)[0].role_code).toBe('personal');
    } finally {
      again.close();
    }
  });
});
