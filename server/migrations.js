// Migrações leves do banco, chamadas por openDb (db.js). CREATE TABLE IF NOT EXISTS não acrescenta
// coluna em banco que já existe, então cada passo confere a tabela antes de agir: rodar de novo não muda nada.
import { fillMissingInternalCodes } from './student-codes.js';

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

// Conflitos de alterações (RF-12, RN-01, ADR-0002 §6; modelo §4.8). O op_uid é FK de sync_ops: todo conflito
// nasce de uma operação já registrada no envio (sync-push grava sync_ops antes do conflito).
const CONFLICTS_SQL = `
CREATE TABLE IF NOT EXISTS sync_conflicts (
  id                INTEGER PRIMARY KEY,
  op_uid            TEXT NOT NULL UNIQUE REFERENCES sync_ops(op_uid),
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

// Banco criado antes da FK: SQLite não acrescenta FK com ALTER, então a tabela é recriada uma vez
// (ADR-0007; modelo §10 D1). foreign_keys desliga fora da transação, e a conferência roda antes do COMMIT.
// Operação que já estava na tabela sem registro em sync_ops ganha um registro de migração (idempotência).
function rebuildConflicts(db) {
  const columns = db.prepare('PRAGMA table_info(sync_conflicts)').all().map((c) => c.name).join(', ');
  db.exec('PRAGMA foreign_keys = OFF');
  try {
    db.exec('BEGIN');
    db.exec('ALTER TABLE sync_conflicts RENAME TO sync_conflicts_antiga');
    db.exec('DROP INDEX IF EXISTS ix_conflicts_open; DROP INDEX IF EXISTS ix_conflicts_status;');
    db.exec(CONFLICTS_SQL);
    db.exec(`INSERT OR IGNORE INTO sync_ops (op_uid, device_id, kind, result, response)
      SELECT op_uid, device_id, 'migracao', CASE WHEN kind = 'rejected' THEN 'rejected' ELSE 'conflict' END,
        json_object('op_uid', op_uid, 'duplicate', json('false'),
          'result', CASE WHEN kind = 'rejected' THEN 'rejected' ELSE 'conflict' END)
      FROM sync_conflicts_antiga WHERE op_uid NOT IN (SELECT op_uid FROM sync_ops)`);
    db.exec(`INSERT INTO sync_conflicts (${columns}) SELECT ${columns} FROM sync_conflicts_antiga`);
    db.exec('DROP TABLE sync_conflicts_antiga');
    if (db.prepare('PRAGMA foreign_key_check(sync_conflicts)').all().length > 0) {
      throw new Error('Migração de sync_conflicts: há linha sem operação ou celular correspondente.');
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  } finally {
    db.exec('PRAGMA foreign_keys = ON');
  }
}

// Cria a tabela com a FK; se ela já existe sem a FK, recria uma vez (ver rebuildConflicts).
function migrateConflicts(db) {
  const exists = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'sync_conflicts'").get();
  const hasFk = db.prepare('PRAGMA foreign_key_list(sync_conflicts)').all().some((f) => f.table === 'sync_ops');
  if (!exists || hasFk) db.exec(CONFLICTS_SQL);
  else rebuildConflicts(db);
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

// Ids que nunca voltam (decisão do Allan, 22/12/2026). Sem AUTOINCREMENT, o SQLite reaproveita o maior id livre:
// ao excluir o último aluno, o próximo cadastro ganha o mesmo id, e uma operação offline antiga do celular cairia
// no registro novo. Com AUTOINCREMENT, o SQLite guarda o maior id já usado (sqlite_sequence) e não o devolve.
// Tabelas que a exclusão de aluno apaga (server/services/admin-students.js) e têm id próprio.
const IDS_NUNCA_REAPROVEITADOS = [
  'students', 'student_restrictions', 'anamnesis_invites', 'appointments', 'schedules', 'executions',
  'execution_items', 'assessments', 'exercise_marks', 'sync_conflicts', 'notifications',
];

/**
 * Recria uma tabela com a mesma estrutura, dados e índices (SQLite não altera a PK de tabela existente).
 * `transformar` recebe o CREATE TABLE antigo e devolve o novo. A tabela nova é criada com outro nome, copiada,
 * a antiga é apagada e a nova recebe o nome original. FK fica desligada fora da transação: apagar a tabela
 * antiga não dispara ON DELETE CASCADE nas filhas. Se a contagem de linhas mudar, a transação é desfeita.
 * `sequenciaMinima` ajusta o sqlite_sequence (só com AUTOINCREMENT) para ids já usados antes da migração.
 */
export function recriarTabela(db, tabela, transformar, sequenciaMinima = 0) {
  const antiga = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?").get(tabela)?.sql;
  if (!antiga) throw new Error(`Migração: a tabela ${tabela} não existe.`);
  const temp = `${tabela}_nova`;
  const nova = transformar(antiga).replace(/^CREATE TABLE\s+"?\w+"?/i, `CREATE TABLE ${temp}`);
  const indices = db.prepare(`SELECT sql FROM sqlite_master WHERE type = 'index' AND tbl_name = ? AND sql IS NOT NULL`)
    .all(tabela).map((r) => r.sql);
  const colunas = db.prepare(`PRAGMA table_info(${tabela})`).all().map((c) => c.name).join(', ');
  const antes = db.prepare(`SELECT COUNT(*) AS n FROM ${tabela}`).get().n;
  const fkAnterior = db.prepare('PRAGMA foreign_keys').get().foreign_keys;
  db.exec('PRAGMA foreign_keys = OFF');
  try {
    db.exec('BEGIN');
    db.exec(nova);
    db.exec(`INSERT INTO ${temp} (${colunas}) SELECT ${colunas} FROM ${tabela}`);
    if (/AUTOINCREMENT/i.test(nova)) {
      // O maior id usado é o maior dos atuais ou o informado (ids já apagados antes da migração).
      db.prepare('DELETE FROM sqlite_sequence WHERE name = ?').run(temp);
      db.prepare(`INSERT INTO sqlite_sequence (name, seq)
        VALUES (?, MAX(?, (SELECT COALESCE(MAX(id), 0) FROM ${temp})))`).run(temp, sequenciaMinima);
    }
    db.exec(`DROP TABLE ${tabela}`);
    db.exec(`ALTER TABLE ${temp} RENAME TO ${tabela}`);
    for (const sql of indices) db.exec(sql);
    if (db.prepare(`SELECT COUNT(*) AS n FROM ${tabela}`).get().n !== antes) {
      throw new Error(`Migração de ${tabela}: a quantidade de linhas mudou.`);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  } finally {
    db.exec(`PRAGMA foreign_keys = ${fkAnterior ? 'ON' : 'OFF'}`);
  }
}

/** Acrescenta AUTOINCREMENT à PK id do CREATE TABLE. Erro se a tabela não tem essa PK (não deve acontecer). */
function comAutoincrement(create) {
  const pk = /\n(\s*)id(\s+)INTEGER PRIMARY KEY(?! AUTOINCREMENT)/;
  if (!pk.test(create)) throw new Error('Migração de ids: PK id INTEGER PRIMARY KEY não encontrada.');
  return create.replace(pk, '\n$1id$2INTEGER PRIMARY KEY AUTOINCREMENT');
}

/** Maior id de aluno já excluído, pela trilha de auditoria (a exclusão grava o id em target_id). */
function maiorAlunoExcluido(db) {
  const row = db.prepare(`SELECT MAX(CAST(target_id AS INTEGER)) AS m FROM audit_log
    WHERE action = 'aluno_excluido' AND target_type = 'aluno'`).get();
  return Number(row?.m ?? 0);
}

/** Recria as tabelas da lista que ainda não têm AUTOINCREMENT. Na segunda vez, não faz nada. */
function garantirIdsNaoReaproveitados(db) {
  for (const tabela of IDS_NUNCA_REAPROVEITADOS) {
    const sql = db.prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = ?`).get(tabela)?.sql ?? '';
    if (/AUTOINCREMENT/i.test(sql)) continue;
    const semente = tabela === 'students' ? maiorAlunoExcluido(db) : 0;
    recriarTabela(db, tabela, comAutoincrement, semente);
  }
}

// Monitoramento do painel (24/12/2026): códigos de erro que o Allan mandou ignorar. O erro continua no log de Erros;
// só deixa de contar no semáforo e de disparar aviso. Uma linha por código; "voltar a avisar" apaga a linha.
const MONITOR_SQL = `
CREATE TABLE IF NOT EXISTS monitor_ignored_codes (
  code       TEXT PRIMARY KEY CHECK (length(code) BETWEEN 1 AND 32),
  ignored_at TEXT NOT NULL,
  ignored_by TEXT NOT NULL DEFAULT ''
);
`;

// Versão do esquema, gravada em PRAGMA user_version (painel: "Versão do banco", via GET /system/status).
// É um contador próprio, não um número de migração: as migrações de migrate() não são numeradas.
// Passos: 1 = esquema completo das migrações deste arquivo (23/12/2026); 2 = tabela monitor_ignored_codes (24/12/2026);
// 3 = devices.user_id, vínculo aparelho-profissional (24/12/2026); 4 = students.internal_code (RM-XXXX) e
// students.birth_date (portal da nutricionista, decisão D4, 31/12/2026).
// Regra: quando uma mudança de estrutura entrar em migrate(), some 1 aqui no mesmo commit.
export const SCHEMA_VERSION = 4;

/** Grava a versão só se o banco estiver atrás: um app mais antigo não rebaixa um banco já atualizado. */
function gravarVersaoDoEsquema(db) {
  const atual = db.prepare('PRAGMA user_version').get().user_version;
  if (atual < SCHEMA_VERSION) db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`);
}

/** Aplica todas as migrações pendentes (papel de acesso RN-S4; troca de senha no primeiro acesso). */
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
  // ADR-0008: tabela de marcações por exercício (IF NOT EXISTS: roda em todo início sem efeito repetido).
  db.exec(EXERCISE_MARKS_SQL);
  // RF-17: central de avisos (tabela 0006 do modelo de dados).
  db.exec(NOTIFICATIONS_SQL);
  // ADR-0011: celulares conectados (tabela devices, modelo §4.5).
  db.exec(DEVICES_SQL);
  // Vínculo aparelho-profissional (24/12/2026, SCHEMA_VERSION 3): profissional que usou o celular por último.
  // NULL = sem vínculo. ADD COLUMN aceita REFERENCES porque o padrão é NULL; ao apagar o usuário, volta a NULL.
  addColumnIfMissing(db, 'devices', 'user_id', 'INTEGER REFERENCES users(id) ON DELETE SET NULL');
  // ADR-0002 §1, §5 e §6: versão e autor da presença (conflito) e tabela de idempotência do envio.
  addColumnIfMissing(db, 'appointments', 'version', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing(db, 'appointments', 'attendance_changed_by', 'TEXT');
  db.exec(SYNC_OPS_SQL);
  // RF-12 (modelo §4.8): conflitos de alterações, com as duas versões para a Rosa conferir.
  migrateConflicts(db);
  // RN-02 / CA-11.7 (modelo §4.10): uid da avaliação do celular (assessment_uid). Repetir o envio não cria outra.
  // ALTER ADD COLUMN não aceita UNIQUE: o índice parcial faz esse papel (só linhas com uid).
  addColumnIfMissing(db, 'assessments', 'uid', 'TEXT CHECK (uid IS NULL OR length(uid) = 36)');
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS ux_assessments_uid ON assessments(uid) WHERE uid IS NOT NULL');
  // ADR-0014 / RF-14: histórico das execuções do backup e fotos de alunos já enviadas (incremental).
  db.exec(BACKUP_SQL);
  // Decisão de 22/12/2026: ids de aluno excluído nunca voltam (ver garantirIdsNaoReaproveitados).
  garantirIdsNaoReaproveitados(db);
  // Portal da nutricionista (31/12/2026, SCHEMA_VERSION 4): código RM-XXXX e data de nascimento do aluno.
  // ADD COLUMN não aceita UNIQUE: o código é preenchido primeiro e o índice único vem depois (NULL repetido vale no SQLite).
  addColumnIfMissing(db, 'students', 'internal_code', 'TEXT');
  addColumnIfMissing(db, 'students', 'birth_date', 'TEXT');
  fillMissingInternalCodes(db);
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS ux_students_internal_code ON students(internal_code)');
  // Monitoramento (24/12/2026): códigos de erro ignorados pelo superuser (SCHEMA_VERSION 2).
  db.exec(MONITOR_SQL);
  gravarVersaoDoEsquema(db);
}

// Backup em outra hospedagem (ADR-0014). Uma linha por execução; photos_sent conta as fotos novas da execução.
const BACKUP_SQL = `
CREATE TABLE IF NOT EXISTS backup_runs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  started_at  TEXT NOT NULL,
  finished_at TEXT,
  status      TEXT NOT NULL CHECK (status IN ('running','ok','failed')),
  trigger     TEXT NOT NULL CHECK (trigger IN ('schedule','catch_up','manual')),
  error_code  TEXT,
  size_bytes  INTEGER,
  photos_sent INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ix_backup_runs_started ON backup_runs(started_at);
CREATE TABLE IF NOT EXISTS backup_photos (
  rel_path   TEXT PRIMARY KEY,
  sent_at    TEXT NOT NULL,
  size_bytes INTEGER NOT NULL
);
`;
