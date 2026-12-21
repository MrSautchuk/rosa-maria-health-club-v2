// Migrações leves do banco, chamadas por openDb (db.js). CREATE TABLE IF NOT EXISTS não acrescenta
// coluna em banco que já existe, então cada passo confere a tabela antes de agir: rodar de novo não muda nada.

/** Acrescenta a coluna só se ainda não existe. */
function addColumnIfMissing(db, table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

// Marcação exercício por exercício (ADR-0008, RF-19). Uma linha por toque; desmarcar grava undone_at.
const EXERCISE_MARKS_SQL = `
CREATE TABLE IF NOT EXISTS exercise_marks (
  id             INTEGER PRIMARY KEY,
  uid            TEXT NOT NULL UNIQUE CHECK (length(uid) = 36),
  appointment_id INTEGER NOT NULL REFERENCES appointments(id),
  student_id     INTEGER NOT NULL REFERENCES students(id),
  block_id       INTEGER NOT NULL REFERENCES blocks(id),
  position       INTEGER NOT NULL CHECK (position >= 0),
  exercise_id    INTEGER NOT NULL REFERENCES exercises(id),
  snapshot       TEXT NOT NULL CHECK (json_valid(snapshot)),
  done_at        TEXT NOT NULL,
  received_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  origin         TEXT NOT NULL,
  undone_at      TEXT,
  undone_origin  TEXT,
  CHECK (undone_at IS NULL OR undone_origin IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_marks_active ON exercise_marks(appointment_id, block_id, position) WHERE undone_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_marks_appt ON exercise_marks(appointment_id);
CREATE INDEX IF NOT EXISTS ix_marks_student ON exercise_marks(student_id, done_at);
`;

// Central de avisos (RF-17, RF-18; modelo §4.11, migração 0006). Um aviso aberto por assunto:
// o índice parcial barra o duplicado enquanto ele não foi resolvido nem dispensado.
const NOTIFICATIONS_SQL = `
CREATE TABLE IF NOT EXISTS notifications (
  id              INTEGER PRIMARY KEY,
  kind            TEXT NOT NULL CHECK (kind IN ('backup_failed','conflict','disk_low','update','absence','device_stale')),
  ref_type        TEXT NOT NULL DEFAULT '',
  ref_id          TEXT NOT NULL DEFAULT '',
  title           TEXT NOT NULL,
  body            TEXT NOT NULL DEFAULT '',
  error_code      TEXT CHECK (error_code IS NULL OR error_code GLOB 'BKP-[0-9][0-9][0-9]'
                    OR error_code GLOB 'SYNC-[0-9][0-9][0-9]' OR error_code GLOB 'NET-[0-9][0-9][0-9]'
                    OR error_code GLOB 'DISK-[0-9][0-9][0-9]' OR error_code GLOB 'UPD-[0-9][0-9][0-9]'
                    OR error_code GLOB 'AUTH-[0-9][0-9][0-9]'),
  requires_action INTEGER NOT NULL DEFAULT 0 CHECK (requires_action IN (0,1)),
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  read_at         TEXT,
  resolved_at     TEXT,
  dismissed_at    TEXT,
  CHECK (requires_action = 0 OR dismissed_at IS NULL),
  CHECK (kind NOT IN ('backup_failed','conflict','device_stale') OR requires_action = 1)
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_notifications_open ON notifications(kind, ref_type, ref_id)
  WHERE resolved_at IS NULL AND dismissed_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_notifications_created ON notifications(created_at);
`;

// Celulares conectados (ADR-0011, modelo §4.5, RF-13, RF-16). Nunca se apaga a linha: revogar só
// preenche revoked_at. O índice de nome vale só para celulares ativos.
const DEVICES_SQL = `
CREATE TABLE IF NOT EXISTS devices (
  id                       TEXT PRIMARY KEY CHECK (length(id) = 36),
  name                     TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 30 AND name = trim(name)),
  token_hash               TEXT NOT NULL UNIQUE CHECK (length(token_hash) = 64),
  created_at               TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  last_seen_at             TEXT,
  last_sync_at             TEXT,
  access_code_version_seen INTEGER,
  revoked_at               TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_devices_name_active ON devices(name COLLATE NOCASE) WHERE revoked_at IS NULL;
`;

// Idempotência do envio do celular (ADR-0002 §5): uma linha por op_uid, com o resultado já dado.
// Operação repetida devolve o resultado guardado. Gravada na mesma transação que aplica a operação.
const SYNC_OPS_SQL = `
CREATE TABLE IF NOT EXISTS sync_ops (
  op_uid      TEXT PRIMARY KEY CHECK (length(op_uid) = 36),
  device_id   TEXT NOT NULL REFERENCES devices(id),
  kind        TEXT NOT NULL,
  result      TEXT NOT NULL CHECK (result IN ('applied','conflict','rejected')),
  response    TEXT NOT NULL CHECK (json_valid(response)),
  received_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
`;

// Conflitos de alterações (RF-12, RN-01, ADR-0002 §6; modelo §4.8). Sem FK para sync_ops de propósito: a gravação
// de conflito de teste do card #82 (tests/conflicts.test.js, travado) usa op_uid que não passa pelo envio.
const CONFLICTS_SQL = `
CREATE TABLE IF NOT EXISTS sync_conflicts (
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
CREATE INDEX IF NOT EXISTS ix_conflicts_open ON sync_conflicts(entity_type, entity_id) WHERE status = 'open';
CREATE INDEX IF NOT EXISTS ix_conflicts_status ON sync_conflicts(status, received_at);
`;

/** Aplica todas as migrações pendentes (papel de acesso RN-S4; troca de senha no primeiro acesso). */
export function migrate(db) {
  // RN-S4: usuários antigos ganham 'personal' (a Rosa continua entrando).
  addColumnIfMissing(db, 'users', 'role_code',
    "TEXT NOT NULL DEFAULT 'personal' CHECK (role_code IN ('personal','nutritionist','superuser'))");
  // Primeiro acesso (decisão de 17/12/2026): 0 para quem já existia, para não trancar ninguém.
  addColumnIfMissing(db, 'users', 'must_change_password', 'INTEGER NOT NULL DEFAULT 0');
  // ADR-0008: tabela de marcações por exercício (IF NOT EXISTS: roda em todo início sem efeito repetido).
  db.exec(EXERCISE_MARKS_SQL);
  // RF-17: central de avisos (tabela 0006 do modelo de dados).
  db.exec(NOTIFICATIONS_SQL);
  // ADR-0011: celulares conectados (tabela devices, modelo §4.5).
  db.exec(DEVICES_SQL);
  // ADR-0002 §1, §5 e §6: versão e autor da presença (conflito) e tabela de idempotência do envio.
  addColumnIfMissing(db, 'appointments', 'version', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing(db, 'appointments', 'attendance_changed_by', 'TEXT');
  db.exec(SYNC_OPS_SQL);
  // RF-12 (modelo §4.8): conflitos de alterações, com as duas versões para a Rosa conferir.
  db.exec(CONFLICTS_SQL);
}
