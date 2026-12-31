// Versão do banco (PRAGMA user_version): gravada depois das migrações, idempotente, sem rebaixar, e lida pelo painel.
import { describe, it, expect } from 'vitest';
import { openDb } from '../server/db.js';
import { migrate, SCHEMA_VERSION } from '../server/migrations.js';
import { systemStatus } from '../server/services/system.js';

const GB = 1024 ** 3;
const fakeStatfs = () => ({ bsize: 4096, blocks: (100 * GB) / 4096, bavail: (50 * GB) / 4096 });

const versao = (db) => db.prepare('PRAGMA user_version').get().user_version;

describe('versão do banco', () => {
  it('banco novo sai com a versão do esquema', () => {
    const db = openDb(':memory:');
    expect(versao(db)).toBe(SCHEMA_VERSION);
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(1);
  });

  it('banco antigo com versão 0 ganha a versão do esquema ao migrar', () => {
    const db = openDb(':memory:');
    db.exec('PRAGMA user_version = 0');
    migrate(db);
    expect(versao(db)).toBe(SCHEMA_VERSION);
  });

  it('rodar a migração de novo não muda nada (idempotente)', () => {
    const db = openDb(':memory:');
    migrate(db);
    migrate(db);
    expect(versao(db)).toBe(SCHEMA_VERSION);
  });

  it('versão maior que a do app é preservada (não rebaixa um banco atualizado)', () => {
    const db = openDb(':memory:');
    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION + 4}`);
    migrate(db);
    expect(versao(db)).toBe(SCHEMA_VERSION + 4);
  });

  it('o status do sistema (painel) mostra o valor real do banco', () => {
    const db = openDb(':memory:');
    expect(systemStatus(db, { statfs: fakeStatfs }).schema_version).toBe(SCHEMA_VERSION);
    db.exec('PRAGMA user_version = 0');
    expect(systemStatus(db, { statfs: fakeStatfs }).schema_version).toBe(0);
  });
});
