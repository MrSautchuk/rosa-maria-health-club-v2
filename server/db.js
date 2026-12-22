// Persistência em SQLite (módulo nativo node:sqlite, sem dependências nativas).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_CAPACITY, DEFAULT_DURATION } from '../shared/domain/schedule.js';
import { migrate } from './migrations.js';

// require() evita que ferramentas de teste/bundler reescrevam o especificador "node:sqlite".
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');

const SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Aluno. "extra" (JSON) permite campos futuros sem migração.
CREATE TABLE IF NOT EXISTS students (
  id         INTEGER PRIMARY KEY,
  name       TEXT NOT NULL,
  phone      TEXT NOT NULL DEFAULT '',
  notes      TEXT NOT NULL DEFAULT '',
  active     INTEGER NOT NULL DEFAULT 1,
  extra      TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- Restrições físicas, lesões e exercícios contraindicados por aluno.
CREATE TABLE IF NOT EXISTS student_restrictions (
  id                           INTEGER PRIMARY KEY,
  student_id                   INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  title                        TEXT NOT NULL,
  region                       TEXT NOT NULL DEFAULT '',
  severity                     TEXT NOT NULL DEFAULT 'atencao' CHECK (severity IN ('atencao','alta')),
  notes                        TEXT NOT NULL DEFAULT '',
  contraindicated_exercise_ids TEXT NOT NULL DEFAULT '[]',
  active                       INTEGER NOT NULL DEFAULT 1,
  created_at                   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at                   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS ix_student_restrictions_student ON student_restrictions(student_id);

-- Links públicos de uso único para o aluno preencher a anamnese via WhatsApp.
CREATE TABLE IF NOT EXISTS anamnesis_invites (
  id         INTEGER PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at TEXT NOT NULL,
  used_at    TEXT,
  revoked_at TEXT
);
CREATE INDEX IF NOT EXISTS ix_anamnesis_invites_student ON anamnesis_invites(student_id);

-- Cadastro global do exercício (sem séries/repetições).
CREATE TABLE IF NOT EXISTS exercises (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  category    TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  photo       TEXT,             -- nome do arquivo em data/uploads (foto do aparelho)
  active      INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS blocks (
  id              INTEGER PRIMARY KEY,
  name            TEXT NOT NULL,
  notes           TEXT NOT NULL DEFAULT '',
  active          INTEGER NOT NULL DEFAULT 1,
  source_block_id INTEGER REFERENCES blocks(id),
  version         INTEGER NOT NULL DEFAULT 1,
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- Prescrição: exercício dentro do bloco, com parâmetros próprios.
CREATE TABLE IF NOT EXISTS block_items (
  id          INTEGER PRIMARY KEY,
  block_id    INTEGER NOT NULL REFERENCES blocks(id) ON DELETE CASCADE,
  exercise_id INTEGER NOT NULL REFERENCES exercises(id),
  position    INTEGER NOT NULL,
  sets        INTEGER,
  reps        TEXT NOT NULL DEFAULT '',
  load        TEXT NOT NULL DEFAULT '',
  rest        TEXT NOT NULL DEFAULT '',
  notes       TEXT NOT NULL DEFAULT ''
);

-- Programação recorrente do aluno (dia da semana + horário).
CREATE TABLE IF NOT EXISTS schedules (
  id           INTEGER PRIMARY KEY,
  student_id   INTEGER NOT NULL REFERENCES students(id),
  weekday      INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 6),
  start_time   TEXT NOT NULL,
  duration_min INTEGER NOT NULL,
  starts_on    TEXT NOT NULL,
  ends_on      TEXT            -- encerrada (exclusão lógica); histórico preservado
);

CREATE TABLE IF NOT EXISTS schedule_blocks (
  schedule_id INTEGER NOT NULL REFERENCES schedules(id) ON DELETE CASCADE,
  block_id    INTEGER NOT NULL REFERENCES blocks(id),
  position    INTEGER NOT NULL,
  PRIMARY KEY (schedule_id, block_id)
);

-- Ocorrência concreta de atendimento (gerada a partir da programação ou por remarcação).
CREATE TABLE IF NOT EXISTS appointments (
  id                    INTEGER PRIMARY KEY,
  student_id            INTEGER NOT NULL REFERENCES students(id),
  date                  TEXT NOT NULL,
  start_time            TEXT NOT NULL,
  duration_min          INTEGER NOT NULL,
  schedule_id           INTEGER REFERENCES schedules(id),
  kind                  TEXT NOT NULL DEFAULT 'regular' CHECK (kind IN ('regular','remarcacao')),
  origin_appointment_id INTEGER REFERENCES appointments(id),
  attendance            TEXT NOT NULL DEFAULT 'pendente' CHECK (attendance IN ('pendente','presente','falta')),
  attendance_at         TEXT,
  block_ids             TEXT,   -- JSON; usado em remarcações (blocos previstos no original)
  created_at            TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_appt_schedule_date ON appointments(schedule_id, date) WHERE schedule_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_appt_date ON appointments(date, start_time);
CREATE UNIQUE INDEX IF NOT EXISTS ux_appt_origin ON appointments(origin_appointment_id) WHERE origin_appointment_id IS NOT NULL;

-- Execução de um bloco, com fotografia (snapshot) da prescrição no momento.
CREATE TABLE IF NOT EXISTS executions (
  id             INTEGER PRIMARY KEY,
  appointment_id INTEGER NOT NULL REFERENCES appointments(id),
  student_id     INTEGER NOT NULL REFERENCES students(id),
  block_id       INTEGER NOT NULL REFERENCES blocks(id),
  done_at        TEXT NOT NULL,
  snapshot       TEXT NOT NULL,
  reverted_at    TEXT
);
CREATE INDEX IF NOT EXISTS ix_exec_appt ON executions(appointment_id);

-- Conclusão individual de cada atividade/exercício do bloco no atendimento.
CREATE TABLE IF NOT EXISTS execution_items (
  id             INTEGER PRIMARY KEY,
  appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  block_id       INTEGER NOT NULL REFERENCES blocks(id),
  block_item_id  INTEGER NOT NULL,
  exercise_id    INTEGER NOT NULL REFERENCES exercises(id),
  done_at        TEXT NOT NULL,
  UNIQUE (appointment_id, block_id, block_item_id)
);
CREATE INDEX IF NOT EXISTS ix_exec_items_appt ON execution_items(appointment_id);

-- Ajustes pontuais de séries, repetições, carga e descanso no atendimento (sem alterar o bloco compartilhado).
CREATE TABLE IF NOT EXISTS appointment_item_overrides (
  appointment_id INTEGER NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  block_id       INTEGER NOT NULL REFERENCES blocks(id),
  block_item_id  INTEGER NOT NULL,
  exercise_id    INTEGER NOT NULL REFERENCES exercises(id),
  sets           INTEGER,
  reps           TEXT,
  load           TEXT,
  rest           TEXT,
  updated_at     TEXT NOT NULL,
  PRIMARY KEY (appointment_id, block_id, block_item_id)
);
CREATE INDEX IF NOT EXISTS ix_appt_overrides_appt ON appointment_item_overrides(appointment_id);

-- Feedback rápido pós-treino (RPE, dor/desconforto e nota da sessão).
CREATE TABLE IF NOT EXISTS session_feedback (
  appointment_id INTEGER PRIMARY KEY REFERENCES appointments(id) ON DELETE CASCADE,
  student_id     INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  rpe            INTEGER CHECK (rpe IS NULL OR (rpe BETWEEN 1 AND 10)),
  pain_level     TEXT NOT NULL DEFAULT 'nenhuma' CHECK (pain_level IN ('nenhuma','leve','moderada','forte')),
  pain_region    TEXT NOT NULL DEFAULT '',
  notes          TEXT NOT NULL DEFAULT '',
  updated_at     TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_session_feedback_student ON session_feedback(student_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS measurement_types (
  id       INTEGER PRIMARY KEY,
  name     TEXT NOT NULL,
  unit     TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  active   INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS assessments (
  id         INTEGER PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id),
  date       TEXT NOT NULL,
  notes      TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS assessment_values (
  assessment_id       INTEGER NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
  measurement_type_id INTEGER NOT NULL REFERENCES measurement_types(id),
  value               REAL NOT NULL,
  PRIMARY KEY (assessment_id, measurement_type_id)
);

-- Usuários do sistema (sem cadastro público; gerenciados pelo administrador).
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY,
  username      TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'Personal Trainer',
  role_code     TEXT NOT NULL DEFAULT 'personal' CHECK (role_code IN ('personal','nutritionist','superuser')),
  password_hash TEXT NOT NULL,
  active        INTEGER NOT NULL DEFAULT 1,
  contact       TEXT NOT NULL DEFAULT '',
  last_login_at TEXT,
  created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

-- Sessões de login por cookie HttpOnly (token armazenado em hash SHA-256).
CREATE TABLE IF NOT EXISTS sessions (
  id           INTEGER PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash   TEXT NOT NULL UNIQUE,
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  expires_at   TEXT NOT NULL,
  revoked_at   TEXT
);
CREATE INDEX IF NOT EXISTS ix_sessions_user ON sessions(user_id);
`;

export const DEFAULT_SETTINGS = {
  capacity: String(DEFAULT_CAPACITY),
  default_duration: String(DEFAULT_DURATION),
  demo_data: '0',
  anamnesis_validity_months: '6',
  assessment_interval_days: '60',
};

/** Abre (ou cria) o banco. Use ':memory:' nos testes. */
export function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  if (file !== ':memory:') db.exec('PRAGMA journal_mode = WAL;');
  db.exec(SCHEMA);
  migrate(db);
  const ins = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) ins.run(k, v);
  return db;
}

const txDepth = new WeakMap();

/** Executa fn dentro de uma transação (chamadas aninhadas reaproveitam a externa). */
export function tx(db, fn) {
  const depth = txDepth.get(db) ?? 0;
  if (depth > 0) {
    txDepth.set(db, depth + 1);
    try { return fn(); } finally { txDepth.set(db, depth); }
  }
  db.exec('BEGIN');
  txDepth.set(db, 1);
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  } finally {
    txDepth.set(db, 0);
  }
}

export const nowIso = () => new Date().toISOString();

export function getSetting(db, key) {
  return db.prepare('SELECT value FROM settings WHERE key = ?').get(key)?.value ?? DEFAULT_SETTINGS[key];
}

export function setSetting(db, key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, String(value));
}

/** Remove todos os dados (usado ao restaurar a demonstração). */
export function wipe(db) {
  db.exec(`
    DELETE FROM exercise_marks; DELETE FROM notifications; DELETE FROM appointment_item_overrides; DELETE FROM execution_items; DELETE FROM executions; DELETE FROM assessment_values; DELETE FROM assessments;
    UPDATE appointments SET origin_appointment_id = NULL; DELETE FROM appointments;
    DELETE FROM schedule_blocks; DELETE FROM schedules; DELETE FROM block_items;
    UPDATE blocks SET source_block_id = NULL; DELETE FROM blocks;
    DELETE FROM exercises; DELETE FROM anamnesis_invites; DELETE FROM student_restrictions; DELETE FROM students; DELETE FROM measurement_types;
  `);
}
