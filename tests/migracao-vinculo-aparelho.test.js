// Migração v2 -> v3 (24/12/2026): devices ganha user_id (vínculo aparelho-profissional). Banco antigo sobe sem perder
// celulares; user_id nulo = sem vínculo. Usa arquivo temporário, porque a migração é testada reabrindo o banco.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it, expect } from 'vitest';
import { openDb } from '../server/db.js';
import { migrate, SCHEMA_VERSION } from '../server/migrations.js';
import { registerDevice } from '../server/services/devices.js';
import * as auth from '../server/services/auth.js';

const versao = (db) => db.prepare('PRAGMA user_version').get().user_version;
const colunas = (db, tabela) => db.prepare(`PRAGMA table_info(${tabela})`).all().map((c) => c.name);

// Devolve o banco ao formato da versão 2: devices sem user_id, com as mesmas colunas, FK e índice de antes.
// Copia as colunas explicitamente (sem user_id) e recria a tabela; FK fica desligada fora da transação.
function voltarParaVersao2(db) {
  const atual = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'devices'").get().sql;
  const v2 = atual
    .replace(/,\s*user_id INTEGER REFERENCES users\(id\) ON DELETE SET NULL/, '')
    .replace(/^CREATE TABLE\s+"?\w+"?/i, 'CREATE TABLE devices_v2');
  const copiar = colunas(db, 'devices').filter((nome) => nome !== 'user_id').join(', ');
  db.exec('PRAGMA foreign_keys = OFF');
  try {
    db.exec('BEGIN');
    db.exec(v2);
    db.exec(`INSERT INTO devices_v2 (${copiar}) SELECT ${copiar} FROM devices`);
    db.exec('DROP TABLE devices');
    db.exec('ALTER TABLE devices_v2 RENAME TO devices');
    db.exec('CREATE UNIQUE INDEX ux_devices_name_active ON devices(name COLLATE NOCASE) WHERE revoked_at IS NULL');
    db.exec('PRAGMA user_version = 2');
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  } finally {
    db.exec('PRAGMA foreign_keys = ON');
  }
}

describe('migração para a versão 3 (devices.user_id)', () => {
  it('a versão do esquema é 3', () => {
    expect(SCHEMA_VERSION).toBe(3);
  });

  it('banco v2 com celulares sobe para v3 sem perder dados; user_id fica nulo', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rm-migracao-'));
    const file = path.join(dir, 'app.db');
    let db = null;
    try {
      db = openDb(file);
      auth.createUser(db, { username: 'rosa', password: 'cafe-da-manha-2026', name: 'Rosa Maria' });
      registerDevice(db, { platform: 'android' });
      registerDevice(db, { platform: 'iphone' });
      const antes = db.prepare('SELECT id, name, token_hash, created_at, last_sync_at FROM devices ORDER BY name').all();
      voltarParaVersao2(db);
      expect(colunas(db, 'devices')).not.toContain('user_id');
      expect(versao(db)).toBe(2);
      db.close();

      db = openDb(file);
      expect(colunas(db, 'devices')).toContain('user_id');
      expect(versao(db)).toBe(3);
      const depois = db.prepare('SELECT id, name, token_hash, created_at, last_sync_at, user_id FROM devices ORDER BY name').all();
      expect(depois.map(({ user_id: _u, ...resto }) => resto)).toEqual(antes);
      expect(depois.every((row) => row.user_id === null)).toBe(true);
      db.close();

      db = openDb(file);
      migrate(db);
      expect(versao(db)).toBe(3);
      expect(db.prepare('SELECT COUNT(*) AS n FROM devices').get().n).toBe(2);
      // Volta ao modo de diário comum antes de fechar: sem arquivos -wal e -shm presos no Windows.
      db.exec('PRAGMA journal_mode = DELETE');
      db.close();
    } finally {
      try { db?.close(); } catch { /* já fechado */ }
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
