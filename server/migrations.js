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

/** Aplica todas as migrações pendentes (papel de acesso RN-S4; troca de senha no primeiro acesso). */
export function migrate(db) {
  // RN-S4: usuários antigos ganham 'personal' (a Rosa continua entrando).
  addColumnIfMissing(db, 'users', 'role_code',
    "TEXT NOT NULL DEFAULT 'personal' CHECK (role_code IN ('personal','nutritionist','superuser'))");
  // Primeiro acesso (decisão de 17/12/2026): 0 para quem já existia, para não trancar ninguém.
  addColumnIfMissing(db, 'users', 'must_change_password', 'INTEGER NOT NULL DEFAULT 0');
  // ADR-0008: tabela de marcações por exercício (IF NOT EXISTS: roda em todo início sem efeito repetido).
  db.exec(EXERCISE_MARKS_SQL);
}
