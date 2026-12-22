// Migração leve (server/migrations.js): banco criado antes da FK de sync_conflicts.op_uid e antes da coluna
// assessments.uid. As linhas antigas continuam, a FK passa a valer e uma segunda migração não muda nada.
import { describe, it, expect } from 'vitest';
import { openDb } from '../server/db.js';
import { migrate } from '../server/migrations.js';
import { registerDevice } from '../server/services/devices.js';

// Tabela como era antes da FK (mesmas colunas e CHECKs, sem REFERENCES sync_ops).
const OLD_CONFLICTS = `
CREATE TABLE sync_conflicts (
  id                INTEGER PRIMARY KEY,
  op_uid            TEXT NOT NULL UNIQUE,
  entity_type       TEXT NOT NULL CHECK (entity_type IN ('appointment','exercise_mark','assessment')),
  entity_id         TEXT NOT NULL,
  field             TEXT NOT NULL,
  kind              TEXT NOT NULL CHECK (kind IN ('both_changed','rejected')),
  rule              TEXT NOT NULL CHECK (rule IN ('latest_wins','absence_rescheduled','rule_violation','target_missing')),
  winner            TEXT CHECK (winner IN ('server','device')),
  server_value      TEXT,
  server_changed_at TEXT,
  server_changed_by TEXT,
  device_value      TEXT,
  device_changed_at TEXT NOT NULL,
  device_id         TEXT NOT NULL REFERENCES devices(id),
  received_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  error_code        TEXT CHECK (error_code IS NULL OR error_code GLOB 'SYNC-[0-9][0-9][0-9]'),
  status            TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved')),
  resolution        TEXT CHECK (resolution IS NULL OR resolution IN ('kept','swapped')),
  resolved_at       TEXT,
  CHECK ((kind = 'both_changed' AND rule IN ('latest_wins','absence_rescheduled') AND winner IS NOT NULL)
      OR (kind = 'rejected' AND rule IN ('rule_violation','target_missing') AND winner IS NULL)),
  CHECK ((status = 'open' AND resolution IS NULL AND resolved_at IS NULL)
      OR (status = 'resolved' AND resolution IS NOT NULL AND resolved_at IS NOT NULL))
);
CREATE INDEX ix_conflicts_open ON sync_conflicts(entity_type, entity_id) WHERE status = 'open';
CREATE INDEX ix_conflicts_status ON sync_conflicts(status, received_at);
`;

const OP_A = '11111111-1111-1111-1111-111111111111';
const OP_ORFA = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';

describe('migração de sync_conflicts para a FK em op_uid', () => {
  it('recria a tabela sem perder linhas, registra a operação órfã e passa a exigir sync_ops', () => {
    const db = openDb(':memory:');
    const dev = registerDevice(db, { platform: 'android' }).device_id;
    db.exec('DROP TABLE sync_conflicts');
    db.exec(OLD_CONFLICTS);
    db.prepare(`INSERT INTO sync_ops (op_uid, device_id, kind, result, response) VALUES (?, ?, 'attendance.set', 'conflict', '{}')`)
      .run(OP_A, dev);
    const insert = db.prepare(`INSERT INTO sync_conflicts (op_uid, entity_type, entity_id, field, kind, rule, winner,
      device_value, device_changed_at, device_id, error_code) VALUES (?, 'appointment', '1', 'attendance', ?, ?, ?, 'presente', '2026-12-20T11:00:00.000Z', ?, ?)`);
    insert.run(OP_A, 'both_changed', 'latest_wins', 'device', dev, null);
    insert.run(OP_ORFA, 'rejected', 'rule_violation', null, dev, 'SYNC-204');

    migrate(db);

    expect(db.prepare('PRAGMA foreign_key_list(sync_conflicts)').all().some((f) => f.table === 'sync_ops')).toBe(true);
    expect(db.prepare('SELECT COUNT(*) AS n FROM sync_conflicts').get().n).toBe(2);
    expect(db.prepare('SELECT kind, result FROM sync_ops WHERE op_uid = ?').get(OP_ORFA))
      .toEqual({ kind: 'migracao', result: 'rejected' });
    expect(db.prepare('PRAGMA foreign_keys').get().foreign_keys).toBe(1);
    expect(() => insert.run('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'both_changed', 'latest_wins', 'device', dev, null))
      .toThrow(/FOREIGN KEY/);
    const indexes = db.prepare(`SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'sync_conflicts'`).all().map((i) => i.name);
    expect(indexes).toEqual(expect.arrayContaining(['ix_conflicts_open', 'ix_conflicts_status']));
  });

  it('rodar a migração de novo não muda nada', () => {
    const db = openDb(':memory:');
    const before = db.prepare('SELECT sql FROM sqlite_master WHERE name = ?').get('sync_conflicts').sql;
    migrate(db);
    migrate(db);
    expect(db.prepare('SELECT sql FROM sqlite_master WHERE name = ?').get('sync_conflicts').sql).toBe(before);
    expect(db.prepare('PRAGMA foreign_keys').get().foreign_keys).toBe(1);
  });
});

describe('migração de assessments.uid', () => {
  it('banco antigo sem a coluna ganha a coluna e o índice único parcial', () => {
    const db = openDb(':memory:');
    db.exec('DROP INDEX ux_assessments_uid');
    db.exec('ALTER TABLE assessments DROP COLUMN uid');
    const student = db.prepare(`INSERT INTO students (name) VALUES ('Ana')`).run();
    db.prepare(`INSERT INTO assessments (student_id, date) VALUES (?, '2026-12-01')`).run(Number(student.lastInsertRowid));

    migrate(db);

    expect(db.prepare('PRAGMA table_info(assessments)').all().some((c) => c.name === 'uid')).toBe(true);
    expect(db.prepare('SELECT COUNT(*) AS n FROM assessments WHERE uid IS NULL').get().n).toBe(1);
    expect(db.prepare(`SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'ux_assessments_uid'`).get()).toBeDefined();
  });
});
