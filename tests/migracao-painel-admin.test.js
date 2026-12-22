// Migração do painel administrativo (server/migrations.js): banco antigo, criado antes do painel, ganha
// as tabelas audit_log e error_log e as colunas users.contact e users.last_login_at. Rodar de novo não muda nada.
import { describe, it, expect } from 'vitest';
import { openDb } from '../server/db.js';
import { migrate } from '../server/migrations.js';

// Simula um banco anterior ao painel: sem as tabelas de log e sem as duas colunas novas de users.
function bancoAntigo() {
  const db = openDb(':memory:');
  db.exec('DROP TABLE audit_log');
  db.exec('DROP TABLE error_log');
  db.exec('ALTER TABLE users DROP COLUMN contact');
  db.exec('ALTER TABLE users DROP COLUMN last_login_at');
  return db;
}

const colunasDeUsers = (db) => db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
const tabela = (db, nome) => db.prepare(`SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?`).get(nome);

describe('migração do painel administrativo', () => {
  it('banco antigo ganha audit_log, error_log, contact e last_login_at', () => {
    const db = bancoAntigo();
    expect(tabela(db, 'audit_log')).toBeUndefined();
    expect(colunasDeUsers(db)).not.toContain('contact');

    migrate(db);

    expect(tabela(db, 'audit_log')).toBeDefined();
    expect(tabela(db, 'error_log')).toBeDefined();
    expect(colunasDeUsers(db)).toEqual(expect.arrayContaining(['contact', 'last_login_at']));
    const indices = db.prepare(`SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name IN ('audit_log','error_log')`)
      .all().map((i) => i.name);
    expect(indices).toEqual(expect.arrayContaining(['ix_audit_log_at', 'ix_error_log_at']));
  });

  it('usuário antigo recebe contact vazio e last_login_at nulo', () => {
    const db = bancoAntigo();
    db.prepare(`INSERT INTO users (name, username, password_hash) VALUES ('Rosa', 'rosa', 'x')`).run();

    migrate(db);

    expect(db.prepare('SELECT contact, last_login_at FROM users WHERE username = ?').get('rosa'))
      .toEqual({ contact: '', last_login_at: null });
  });

  it('rodar a migração de novo é idempotente e não apaga registros de log', () => {
    const db = bancoAntigo();
    migrate(db);
    db.prepare('INSERT INTO audit_log (at, action) VALUES (?, ?)').run('2026-12-20T10:00:00.000Z', 'login');
    const antes = db.prepare('SELECT sql FROM sqlite_master WHERE name IN (?, ?) ORDER BY name').all('audit_log', 'error_log');

    migrate(db);
    migrate(db);

    expect(db.prepare('SELECT COUNT(*) AS n FROM audit_log').get().n).toBe(1);
    expect(db.prepare('SELECT sql FROM sqlite_master WHERE name IN (?, ?) ORDER BY name').all('audit_log', 'error_log'))
      .toEqual(antes);
    expect(colunasDeUsers(db).filter((c) => c === 'contact')).toHaveLength(1);
  });
});
