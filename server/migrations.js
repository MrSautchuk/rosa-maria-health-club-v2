// Migrações leves do banco, chamadas por openDb (db.js). CREATE TABLE IF NOT EXISTS não acrescenta
// coluna em banco que já existe, então cada passo confere a tabela antes de agir: rodar de novo não muda nada.

/** Acrescenta a coluna só se ainda não existe. */
function addColumnIfMissing(db, table, column, definition) {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all();
  if (!columns.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

/** Aplica todas as migrações pendentes (papel de acesso RN-S4; troca de senha no primeiro acesso). */
export function migrate(db) {
  // RN-S4: usuários antigos ganham 'personal' (a Rosa continua entrando).
  addColumnIfMissing(db, 'users', 'role_code',
    "TEXT NOT NULL DEFAULT 'personal' CHECK (role_code IN ('personal','nutritionist','superuser'))");
  // Primeiro acesso (decisão de 17/12/2026): 0 para quem já existia, para não trancar ninguém.
  addColumnIfMissing(db, 'users', 'must_change_password', 'INTEGER NOT NULL DEFAULT 0');
}
