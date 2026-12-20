// Migrações leves do banco, chamadas por openDb (db.js). CREATE TABLE IF NOT EXISTS não acrescenta
// coluna em banco que já existe, então cada passo confere a tabela antes de agir: rodar de novo não muda nada.

/** Acrescenta a coluna só se ainda não existe. */
function addColumnIfMissing(db, table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

// Trilha de auditoria e registro de erros do painel (painel-administrativo.md). Sem chave estrangeira
// para users: a trilha tem de sobreviver à exclusão de um usuário. Nunca guardar senha, token, CPF ou saúde.
const LOG_TABLES = `
CREATE TABLE IF NOT EXISTS audit_log (
  id             INTEGER PRIMARY KEY,
  at             TEXT NOT NULL,
  actor_user_id  INTEGER,
  actor_username TEXT,   -- nulo quando o login falhou com usuário inexistente
  actor_role     TEXT,
  action         TEXT NOT NULL,
  target_type    TEXT NOT NULL DEFAULT '',
  target_id      TEXT NOT NULL DEFAULT '',
  detail         TEXT NOT NULL DEFAULT '',
  ip             TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS ix_audit_log_at ON audit_log(at);
CREATE TABLE IF NOT EXISTS error_log (
  id         INTEGER PRIMARY KEY,
  at         TEXT NOT NULL,
  code       TEXT NOT NULL,
  request_id TEXT NOT NULL DEFAULT '',
  user_id    INTEGER,
  username   TEXT NOT NULL DEFAULT '',
  role_code  TEXT,
  route      TEXT NOT NULL DEFAULT '',
  status     INTEGER NOT NULL,
  detail     TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS ix_error_log_at ON error_log(at);
`;

/** Aplica todas as migrações pendentes (papel de acesso RN-S4; primeiro acesso; painel do superuser). */
export function migrate(db) {
  // RN-S4: usuários antigos ganham 'personal' (a Rosa continua entrando).
  addColumnIfMissing(db, 'users', 'role_code',
    "TEXT NOT NULL DEFAULT 'personal' CHECK (role_code IN ('personal','nutritionist','superuser'))");
  // Primeiro acesso (decisão de 17/12/2026): 0 para quem já existia, para não trancar ninguém.
  addColumnIfMissing(db, 'users', 'must_change_password', 'INTEGER NOT NULL DEFAULT 0');
  // Painel do superuser: contato de quem recebe a senha e último acesso (nulo até o primeiro login).
  addColumnIfMissing(db, 'users', 'contact', "TEXT NOT NULL DEFAULT ''");
  addColumnIfMissing(db, 'users', 'last_login_at', 'TEXT');
  db.exec(LOG_TABLES);
}
