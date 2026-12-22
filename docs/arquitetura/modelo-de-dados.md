# Modelo de dados — Rosa Maria Health Club

**Etapa 2 · 29/11/2026 · Autor:** database-architect (para o tech-lead) · **Base:** ADR-0002, 0003,
0004, 0005, 0007, 0008, 0010, 0011. Tudo aqui está **planejado, não aplicado**: as migrations nascem nos cards.

> **REVISÃO 20/12/2026 (sistema na nuvem, login e senha).** Este documento é um **plano**, e parte dele
> ficou superada. O que vale hoje: o banco real tem `users` e `sessions` (login e senha, ADR-0012, em
> `server/db.js`). **Superado, não implementar:**
> - §4.2 `auth_state` (código de acesso e de recuperação) e §4.3 `auth_lockout` com escopo `access`/`recovery`:
>   trocados por `users` (senha com hash). A trava por tentativas continua, agora por usuário.
> - §4.4 `sessions`: vale a tabela real de `server/db.js`, não a descrita aqui.
> - Colunas `backup_*` de `auth_state` e §4.12 `backup_runs`: o backup agora é criptografado com chave
>   pública (`age`) e enviado a outra hospedagem (ADR-0014); a tabela será redesenhada nessa história.
> - `devices.access_code_version_seen`: não existe mais código de acesso.
> - Configurações `lan_hostname` e `backup_email`: removidas (ADR-0003, ADR-0005, ADR-0010 descartados).
> Segue valendo: `devices`, `sync_ops`, `sync_conflicts`, `exercise_marks`, `notifications`, o banco do
> celular e as consultas críticas. Cards antigos citados aqui devem ser ignorados (cards vigentes: Taiga, "Rosa v2").

> **Revisão 29/11/2026 (ajustes da aprovação 3, ADR-0011):** `devices.name` com 1 a 30 caracteres e
> índice de nome único entre celulares ativos (§4.5); aviso `device_stale` em `notifications` (§4.11);
> hora da última sincronização que deu certo no celular (§6). Como nenhuma migration foi aplicada, as
> mudanças entram direto na 0002 e na 0006 planejadas.

## 1. Visão geral (para júnior)

1. O banco é **SQLite** (`node:sqlite`, sem dependência nativa): **um arquivo só** (`data/rosamaria.db`), modo WAL.
2. Datas com hora são **texto ISO 8601 em UTC** (`2026-11-29T08:15:00.000Z`), como hoje; datas puras são `YYYY-MM-DD` e horários `HH:MM`.
3. Registros criados no computador têm id **`INTEGER PRIMARY KEY`** (o SQLite numera sozinho).
4. Onde o **celular cria** o registro offline (marcação de exercício, avaliação, aparelho, operação), há um **UUID em `TEXT`**, gerado lá, que vira a chave de idempotência.
5. Toda mudança de esquema é uma migration numerada com `up` e `down` (ADR-0007); `PRAGMA foreign_keys = ON` sempre.

## 2. Diagrama

```mermaid
erDiagram
  students ||--o{ schedules : "tem programação"
  students ||--o{ appointments : "tem atendimento"
  students ||--o{ assessments : "tem avaliação"
  students ||--o{ executions : "histórico antigo"
  students ||--o{ exercise_marks : "fez exercício"
  schedules ||--o{ schedule_blocks : "usa treinos"
  blocks ||--o{ schedule_blocks : "entra em"
  blocks ||--o{ block_items : "contém"
  blocks |o--o{ blocks : "cópia de"
  exercises ||--o{ block_items : "prescrito em"
  schedules |o--o{ appointments : "gera"
  appointments |o--o| appointments : "remarcação de"
  appointments ||--o{ executions : "histórico antigo"
  appointments ||--o{ exercise_marks : "marcações"
  blocks ||--o{ exercise_marks : "treino"
  exercises ||--o{ exercise_marks : "exercício"
  assessments ||--o{ assessment_values : "valores"
  measurement_types ||--o{ assessment_values : "medida"
  devices ||--o{ sync_ops : "enviou"
  sync_ops ||--o| sync_conflicts : "gerou"
  settings { TEXT key PK }
  schema_migrations { INTEGER version PK }
  auth_state { INTEGER id PK "sempre 1" }
  auth_lockout { TEXT scope PK }
  sessions { TEXT token_hash PK }
  devices { TEXT id PK "UUID" }
  sync_ops { TEXT op_uid PK }
  sync_conflicts { INTEGER id PK }
  exercise_marks { INTEGER id PK }
  notifications { INTEGER id PK }
  backup_runs { INTEGER id PK }
```

`sync_conflicts.entity_id` e `notifications.ref_id` **não** têm chave estrangeira de propósito: apontam
para tabelas diferentes conforme o tipo e o alvo pode ter sido apagado (ADR-0002 §6, `target_missing`).

## 3. Tabelas existentes

| Tabela | Muda? | O quê |
| --- | --- | --- |
| `settings` | Só dados | Chaves novas (§4.13), sem mudar o esquema |
| `students`, `exercises`, `blocks`, `block_items`, `schedules`, `schedule_blocks`, `measurement_types`, `assessment_values` | Não | — |
| `appointments` | **Sim** (0003) | `version`, `attendance_changed_at`, `attendance_changed_by` (§4.6) |
| `assessments` | **Sim** (0005) | `uid`, `origin`, `received_at` (§4.9) |
| `executions` | Não (esquema) | Vira **histórico somente leitura** (ADR-0008): nada novo é gravado; continua no histórico do aluno (RF-10). Sem conversão de dado antigo |

**Impactos no código atual (para o back, sem mudar regra):**
- `dropPristineFuture` (`schedules.js`) apaga atendimentos "intocados". Com `exercise_marks` apontando
  para `appointments` por FK, o `DELETE` **falharia**. A condição precisa ganhar
  `NOT EXISTS (SELECT 1 FROM exercise_marks m WHERE m.appointment_id = appointments.id)` (inclusive
  marcações desfeitas, que são histórico — RN-E5). Ver dúvida D2.
- `wipe()` (`db.js`) precisa apagar `exercise_marks`, `sync_conflicts`, `sync_ops` e `notifications`
  antes de `appointments`. As tabelas de acesso (`auth_*`, `sessions`, `devices`) **não** são apagadas
  por ele.
- `blocks.writeItems` apaga e regrava `block_items` (o id muda). Por isso `exercise_marks` guarda
  `block_id + position + exercise_id`, nunca `block_items.id` (ADR-0008).

## 4. Tabelas e colunas novas

Padrão de hora (abreviado `AGORA` abaixo): `(strftime('%Y-%m-%dT%H:%M:%fZ','now'))`.
Códigos de erro seguem RN-06: `CHECK (error_code IS NULL OR error_code GLOB '[A-Z]*-[0-9][0-9][0-9]')`
(abreviado `CHK_ERRO`).

### 4.1 `schema_migrations` — migration 0001/migrate.js · RNF-10, RNF-11, CA-15.2

| Coluna | Tipo | Nulo? | Padrão | CHECK | Descrição |
| --- | --- | --- | --- | --- | --- |
| `version` | INTEGER PK | não | — | `version > 0` | Número do arquivo (`0004` → 4) |
| `name` | TEXT | não | — | — | Nome curto (`exercise_marks`) |
| `applied_at` | TEXT | não | AGORA | — | Quando foi aplicada |

Versão do banco = `SELECT MAX(version) FROM schema_migrations` (vai no backup e no pacote de atualização).

### 4.2 `auth_state` — [SUPERADO em 20/12/2026: ver aviso no topo] — 0002 (+ colunas de backup na 0007) · RF-13, RF-14, RNF-SEG-04/05

Linha única. Não existe linha = sistema **ainda não configurado** (`GET /api/auth/status`).

| Coluna | Tipo | Nulo? | Padrão | CHECK | Descrição |
| --- | --- | --- | --- | --- | --- |
| `id` | INTEGER PK | não | 1 | `id = 1` | Garante uma linha só |
| `access_code_hash` | TEXT | não | — | `LIKE 'scrypt$%'` | `scrypt$N$r$p$salt$hash` (RNF-SEG-05) |
| `access_code_version` | INTEGER | não | 1 | `>= 1` | Sobe a cada troca de código (CA-13.5, 13.6, 13.8) |
| `recovery_code_hash` | TEXT | não | — | `LIKE 'scrypt$%'` | Mesmo formato |
| `backup_public_key` | TEXT | sim (0007) | — | — | X25519 pública, DER SPKI em base64 (o "cadeado", ADR-0005) |
| `backup_private_key_wrapped` | TEXT | sim (0007) | — | — | Privada trancada: `base64(iv)$base64(tag)$base64(cifra)` (AES-256-GCM) |
| `backup_key_salt` | TEXT | sim (0007) | — | — | ~~Sal (base64) do scrypt que deriva a chave do código de recuperação~~ *(superado em 21/12/2026, ADR-0014)* |
| `backup_key_params` | TEXT | sim (0007) | — | — | **Acrescentada:** `N$r$p` do scrypt usado para trancar |
| `configured_at` | TEXT | não | AGORA | — | Primeira configuração (CA-13.1) |
| `updated_at` | TEXT | não | AGORA | — | Última troca de código |

`backup_key_params` existe porque o cabeçalho do `.rmbackup` precisa dos parâmetros exatos do scrypt
(ADR-0005 §2) e eles podem subir no futuro; sem a coluna, um backup trancado com parâmetros antigos não
abriria. As colunas de backup são anuláveis porque a 0007 as acrescenta com `ALTER TABLE` numa linha
que pode já existir; o serviço de backup trata `NULL` como erro `BKP-` (não há chave para trancar).

### 4.3 `auth_lockout` — [SUPERADO em 20/12/2026: ver aviso no topo] — 0002 · RN-04, CA-13.4, RNF-SEG-02

| Coluna | Tipo | Nulo? | Padrão | CHECK | Descrição |
| --- | --- | --- | --- | --- | --- |
| `scope` | TEXT PK | não | — | `IN ('access','recovery')` | Um contador por código |
| `failures` | INTEGER | não | 0 | `>= 0` | Erros seguidos (`-- RN-04`: 5 livres) |
| `locked_until` | TEXT | sim | — | — | Até quando a próxima tentativa espera |
| `updated_at` | TEXT | não | AGORA | — | Última tentativa |

A 0002 já insere as duas linhas (`failures = 0`). Fica no banco para recarregar a página não zerar.

### 4.4 `sessions` — [vale a tabela real de `server/db.js`] — 0002 · RN-11, RNF-SEG-01

| Coluna | Tipo | Nulo? | Padrão | CHECK | Descrição |
| --- | --- | --- | --- | --- | --- |
| `token_hash` | TEXT PK | não | — | `length(token_hash) = 64` | SHA-256 (hex) do cookie `rm_session`; o token puro nunca é gravado |
| `created_at` | TEXT | não | AGORA | — | Abertura pelo código |
| `last_seen_at` | TEXT | não | AGORA | — | Atualizado a cada pedido; vencida se `< agora − 15 min` (`-- RN-11`) |
| `revoked_at` | TEXT | sim | — | — | Bloqueio manual/troca de código |

Sem índice extra: a busca é sempre pela PK. Sessões vencidas podem ser apagadas na abertura de outra.

### 4.5 `devices` — 0002 · RF-11, RF-13, RF-16, CA-13.8

| Coluna | Tipo | Nulo? | Padrão | CHECK | Descrição |
| --- | --- | --- | --- | --- | --- |
| `id` | TEXT PK | não | — | `length(id) = 36` | UUID gerado no registro (`POST /api/devices`) |
| `name` | TEXT | não | — | `length(name) BETWEEN 1 AND 30 AND name = trim(name)` | Nome nos avisos, conflitos e lista. Automático no registro: `Android` ou `iPhone`, com ` 2`, ` 3`… se repetir (CA-17.5, T-12.23); renomeável no computador (`PATCH /api/devices/{id}`) |
| `token_hash` | TEXT UNIQUE | não | — | `length(token_hash) = 64` | SHA-256 do `device_token` |
| `created_at` | TEXT | não | AGORA | — | Registro |
| `last_seen_at` | TEXT | sim | — | — | Último pedido qualquer (RF-16, "visto há…") |
| `last_sync_at` | TEXT | sim | — | — | Última sincronização completa: gravada quando `GET /api/sync/snapshot` responde 200 (último passo, depois do push). Base do aviso de 3 dias (CA-11.6, CA-17.4) |
| ~~`access_code_version_seen`~~ | ~~INTEGER~~ | ~~sim~~ | ~~—~~ | ~~—~~ | ~~Versão de código que o celular já conhece (CA-13.8)~~ *NÃO SE APLICA (20/12/2026): sem código de acesso (ADR-0012)* |
| `revoked_at` | TEXT | sim | — | — | Revogado: token deixa de valer na hora (ameaça A2). Nunca se apaga a linha (`sync_ops` aponta para ela) |

Índice (revisão ADR-0011): `CREATE UNIQUE INDEX ux_devices_name_active ON devices(name COLLATE NOCASE) WHERE revoked_at IS NULL;`
— dois celulares ativos não podem ter o mesmo nome (T-12.25); um revogado não segura o nome. O
`NOCASE` do SQLite só ignora maiúsculas em letras sem acento: o serviço confere antes, comparando com
`toLocaleLowerCase('pt-BR')`, e responde 422 com `errors.name`; o índice é a rede de segurança.

`stale` (no `Device` da API) **não é coluna**: é calculado na leitura por
`shared/domain/device-staleness.js` (`COALESCE(last_sync_at, created_at)` há 72 h ou mais).

### 4.6 `appointments` (colunas novas) — 0003 · RN-01, RF-12, CA-12.1

| Coluna | Tipo | Nulo? | Padrão | CHECK | Descrição |
| --- | --- | --- | --- | --- | --- |
| `version` | INTEGER | não | 1 | `version >= 1` | Sobe a cada mudança de presença, de qualquer origem |
| `attendance_changed_at` | TEXT | sim | — | — | Hora (relógio de quem alterou) da última mudança de presença |
| `attendance_changed_by` | TEXT | sim | — | — | `'computer'` ou `devices.id` |

Backfill na 0003: `attendance_changed_at = attendance_at`, `attendance_changed_by = 'computer'` onde
`attendance <> 'pendente'`. `attendance_changed_by` não tem FK porque `'computer'` não é aparelho.

### 4.7 `sync_ops` — 0003 · RF-11, RNF-05, RNF-08, RNF-10

| Coluna | Tipo | Nulo? | Padrão | CHECK | Descrição |
| --- | --- | --- | --- | --- | --- |
| `op_uid` | TEXT PK | não | — | `length(op_uid) = 36` | UUID da operação: chave de idempotência |
| `device_id` | TEXT FK `devices(id)` | não | — | — | Quem mandou |
| `kind` | TEXT | não | — | `IN ('attendance.set','exercise_mark.set','exercise_mark.undo','assessment.create')` | RN-02 |
| `format` | INTEGER | não | — | `format >= 1` | Formato da operação (ADR-0002 §2) |
| `device_created_at` | TEXT | não | — | — | Hora do celular ao marcar |
| `received_at` | TEXT | não | AGORA | — | Hora de chegada no servidor |
| `result` | TEXT | não | — | `IN ('applied','conflict','rejected')` | Resultado final |
| `target_type` | TEXT | sim | — | `IN ('appointment','exercise_mark','assessment')` | Registro afetado |
| `target_id` | TEXT | sim | — | — | id/uid afetado (texto, porque pode ser número ou UUID) |
| `error_code` | TEXT | sim | — | CHK_ERRO | `SYNC-` quando `rejected` |
| `detail` | TEXT | sim | — | `detail IS NULL OR json_valid(detail)` | **Resposta** devolvida ao celular (para repetir igual). **Nunca o payload**: avaliação é dado de saúde e não deve ser duplicada aqui |

Gravação em `sync_ops` e aplicação da operação na **mesma transação** (ADR-0002 §4). Sem índice extra.

### 4.8 `sync_conflicts` — 0003 · RN-01, RF-12, CA-12.1..12.3, ADR-0002 §5–6

| Coluna | Tipo | Nulo? | Padrão | CHECK | Descrição |
| --- | --- | --- | --- | --- | --- |
| `id` | INTEGER PK | não | — | — | — |
| `op_uid` | TEXT FK `sync_ops(op_uid)` **UNIQUE** | não | — | — | Operação que gerou (uma operação gera no máximo um conflito) |
| `entity_type` | TEXT | não | — | `IN ('appointment','exercise_mark','assessment')` | Tipo do registro |
| `entity_id` | TEXT | não | — | — | id do atendimento, ou uid da marcação/avaliação |
| `field` | TEXT | não | — | — | Ex.: `attendance`, `exercise_mark`, `assessment` |
| `kind` | TEXT | não | — | `IN ('both_changed','rejected')` | Mudou nos dois lados / não deu para aplicar |
| `rule` | TEXT | não | — | `IN ('latest_wins','absence_rescheduled','rule_violation','target_missing')` | Regra aplicada (`-- RN-01`) |
| `winner` | TEXT | sim | — | `IN ('server','device')` | `NULL` quando `rejected` |
| `server_value` | TEXT | sim | — | — | Valor no computador (ex.: `falta`) |
| `server_changed_at` / `server_changed_by` | TEXT | sim | — | — | Quando/onde mudou no computador |
| `device_value` | TEXT | sim | — | — | Valor mandado pelo celular (JSON para marcação/avaliação rejeitada) |
| `device_changed_at` | TEXT | não | — | — | Hora do celular |
| `device_id` | TEXT | não | — | — | Aparelho (cópia de `sync_ops.device_id`, para a tela) |
| `received_at` | TEXT | não | AGORA | — | Chegada |
| `error_code` | TEXT | sim | — | CHK_ERRO | `SYNC-` quando `rejected` |
| `status` | TEXT | não | `'open'` | `IN ('open','resolved')` | Conferido pela Rosa? |
| `resolution` | TEXT | sim | — | `IN ('kept','swapped')` | Manteve a que valeu / trocou pela outra (CA-12.2) |
| `resolved_at` | TEXT | sim | — | — | Quando conferiu |

CHECKs de coerência da tabela (acrescentados, evitam combinação impossível):

```sql
CHECK ((kind = 'both_changed' AND rule IN ('latest_wins','absence_rescheduled') AND winner IS NOT NULL)
    OR (kind = 'rejected' AND rule IN ('rule_violation','target_missing') AND winner IS NULL)),
CHECK ((status = 'open' AND resolution IS NULL AND resolved_at IS NULL)
    OR (status = 'resolved' AND resolution IS NOT NULL AND resolved_at IS NOT NULL))
```

Índice: `CREATE INDEX ix_conflicts_open ON sync_conflicts(entity_type, entity_id) WHERE status = 'open';`

Banco criado antes da FK: `migrations.js` recria a tabela uma vez (desliga `foreign_keys` fora da transação,
copia as linhas, roda `PRAGMA foreign_key_check` antes do `COMMIT`). Operação antiga sem `sync_ops` ganha um
registro com `kind = 'migracao'`.
— serve o contador (CA-12.3) e o selo "conflito" no registro (CA-12.1).

### 4.9 `exercise_marks` — 0004 · RF-19, RN-12, RN-E5, RN-E6, ADR-0008

| Coluna | Tipo | Nulo? | Padrão | CHECK | Descrição |
| --- | --- | --- | --- | --- | --- |
| `id` | INTEGER PK | não | — | — | — |
| `uid` | TEXT UNIQUE | não | — | `length(uid) = 36` | UUID (celular ou computador) |
| `appointment_id` | INTEGER FK `appointments(id)` | não | — | — | Atendimento |
| `student_id` | INTEGER FK `students(id)` | não | — | — | Aluno (CA-19.3) |
| `block_id` | INTEGER FK `blocks(id)` | não | — | — | Treino |
| `position` | INTEGER | não | — | `position >= 0` | Posição do exercício no treino (identidade estável) |
| `exercise_id` | INTEGER FK `exercises(id)` | não | — | — | Conferido contra a posição; se não bate → `rejected` |
| `snapshot` | TEXT | não | — | `json_valid(snapshot)` | Fotografia: treino, exercício, séries, reps, carga, descanso, obs. (`-- RN-E5`) |
| `done_at` | TEXT | não | — | — | Hora da marcação (relógio de quem marcou) |
| `received_at` | TEXT | não | AGORA | — | Chegada no servidor |
| `origin` | TEXT | não | — | — | `'computer'` ou `devices.id` |
| `undone_at` | TEXT | sim | — | — | Desmarcado (não apaga, `-- RN-E6`) |
| `undone_origin` | TEXT | sim | — | `undone_at IS NULL OR undone_origin IS NOT NULL` | Quem desmarcou |

Índices:
- `CREATE UNIQUE INDEX ux_marks_active ON exercise_marks(appointment_id, block_id, position) WHERE undone_at IS NULL;` — no máximo uma marcação ativa por exercício.
- `CREATE INDEX ix_marks_appt ON exercise_marks(appointment_id);` — **acrescentado**: o índice parcial só serve consultas com `undone_at IS NULL`; o histórico e o `NOT EXISTS` de `dropPristineFuture` precisam de todas.
- `CREATE INDEX ix_marks_student ON exercise_marks(student_id, done_at);` — **acrescentado**: histórico do aluno (RF-10) sem varrer a tabela, que é a que mais cresce (≈ 8 linhas por aula).

Sem FK de `ON DELETE CASCADE`: apagar treino, exercício ou atendimento com marcação é bloqueado (exclusão lógica, RN-E6).

### 4.10 `assessments` (colunas novas) — 0005 · RF-11 (CA-11.7), RN-02

| Coluna | Tipo | Nulo? | Padrão | CHECK | Descrição |
| --- | --- | --- | --- | --- | --- |
| `uid` | TEXT | sim | — | `uid IS NULL OR length(uid) = 36` | UUID do celular (`assessment_uid`); `NULL` nas do computador e nas antigas |
| `origin` | TEXT | não | `'computer'` | — | `'computer'` ou `devices.id` |
| `received_at` | TEXT | sim | — | — | Chegada (só as do celular) |

Índice: `CREATE UNIQUE INDEX ux_assessments_uid ON assessments(uid) WHERE uid IS NOT NULL;`
(`ALTER TABLE ADD COLUMN` não aceita `UNIQUE`, por isso o índice separado.)

Idempotência: `POST /students/{id}/assessments` aceita `assessment_uid` (o mesmo uid da operação `assessment.create`
da fila). Com uid já existente, devolve a avaliação existente e não cria outra; o `sync-push` usa o mesmo uid.
Uid de outro aluno responde 409.

### 4.11 `notifications` — 0006 · RF-17, RF-18, RF-12, RF-14, RF-15, RF-16

| Coluna | Tipo | Nulo? | Padrão | CHECK | Descrição |
| --- | --- | --- | --- | --- | --- |
| `id` | INTEGER PK | não | — | — | — |
| `kind` | TEXT | não | — | `IN ('backup_failed','conflict','disk_low','update','absence','device_stale')` | Assunto (`device_stale` = celular 72 h sem sincronizar, CA-17.4) |
| `ref_type` | TEXT | não | `''` | — | `appointment`, `sync_conflict`, `backup`, `disk`, `app_version`, `device` |
| `ref_id` | TEXT | não | `''` | — | id do alvo (texto: pode ser número ou versão `1.4.0`) |
| `title` / `body` | TEXT | não | — | — | Texto em português (ex.: "<Aluno> faltou, remarcar?") |
| `error_code` | TEXT | sim | — | CHK_ERRO | `BKP-`, `DISK-`, `UPD-`, `SYNC-` |
| `requires_action` | INTEGER | não | 0 | `IN (0,1)` | 1 = só some ao resolver (CA-17.3) |
| `created_at` | TEXT | não | AGORA | — | Data e hora do aviso (CA-17.2) |
| `read_at` / `resolved_at` / `dismissed_at` | TEXT | sim | — | — | Lido / assunto resolvido / dispensado ("não vai remarcar", CA-18.3) |

CHECKs acrescentados: `CHECK (requires_action = 0 OR dismissed_at IS NULL)` (aviso que exige ação não se
dispensa) e `CHECK (kind NOT IN ('backup_failed','conflict','device_stale') OR requires_action = 1)` (`-- RN-08`, CA-17.3, CA-17.4).

**Aviso `device_stale` (ADR-0011):** `ref_type='device'`, `ref_id` = UUID do celular,
`requires_action=1`, `target_route='/configuracoes/celular?celular=<uuid>'`, título e corpo de T-07.11
com o nome e a data (`dd/mm`, hora local) da última sincronização. Criado pelo job
`server/jobs/device-stale-check.js` (ao ligar e a cada 1 h) com `INSERT ... ON CONFLICT DO NOTHING`
(o índice `ux_notifications_open` garante um por celular). `resolved_at` é gravado na sincronização
completa desse celular e na revogação. Ao renomear, o serviço reescreve o `title` do aviso aberto na
mesma transação.

Índice: `CREATE UNIQUE INDEX ux_notifications_open ON notifications(kind, ref_type, ref_id) WHERE resolved_at IS NULL AND dismissed_at IS NULL;`

`ref_type`/`ref_id` são `NOT NULL DEFAULT ''` (ajuste do contrato): no SQLite, `NULL` nunca é igual a
`NULL` num índice único, então dois avisos `backup_failed` com `ref_id NULL` passariam. Com `''` (ou um
valor fixo, ex. `ref_type='backup', ref_id=''`) a duplicação é barrada. O serviço usa
`INSERT ... ON CONFLICT DO NOTHING`.

### 4.12 `backup_runs` — [A REDESENHAR: ADR-0014] — 0007 · RF-14, RN-07, RN-08, CA-14.3..14.5

| Coluna | Tipo | Nulo? | Padrão | CHECK | Descrição |
| --- | --- | --- | --- | --- | --- |
| `id` | INTEGER PK | não | — | — | — |
| `started_at` | TEXT | não | AGORA | — | Início |
| `finished_at` | TEXT | sim | — | — | Fim |
| `status` | TEXT | não | `'running'` | `IN ('running','ok','failed')` | Resultado |
| `"trigger"` | TEXT | não | — | `IN ('schedule','catch_up','manual')` | Horário / atrasado (CA-14.3) / teste |
| `error_code` | TEXT | sim | — | CHK_ERRO | `BKP-` |
| `size_bytes` | INTEGER | sim | — | `size_bytes >= 0` | Tamanho do anexo (limite 20 MB) |
| `app_version` | TEXT | não | — | — | Versão do sistema |
| `schema_version` | INTEGER | não | — | — | `MAX(schema_migrations.version)` |

CHECK acrescentado: `CHECK ((status = 'running' AND finished_at IS NULL) OR (status <> 'running' AND finished_at IS NOT NULL))`
e `CHECK (status <> 'failed' OR error_code IS NOT NULL)`. `trigger` é palavra do SQL: escreva sempre
entre aspas duplas. Índice: `CREATE INDEX ix_backup_runs_ok ON backup_runs(finished_at) WHERE status = 'ok';`

### 4.13 Chaves novas em `settings` (sem migration de esquema)

| Chave | Padrão | Validação no serviço | Origem |
| --- | --- | --- | --- |
| ~~`lan_hostname`~~ | — | **REMOVIDA** (ADR-0003 descartado) | — |
| ~~`backup_email`~~ | — | **REMOVIDA** (ADR-0005 e ADR-0010 descartados) | — |
| ~~`lan_hostname`~~ | ~~`''`~~ | ~~`''`, `rosamaria.local` ou `rosamaria.home.arpa`~~ | ~~ADR-0003~~ *DESCARTADO em 20/12/2026 (nuvem)* |
| ~~`backup_email`~~ | ~~`''`~~ | ~~e-mail válido~~ | ~~CA-14.1~~ *superado em 21/12/2026: backup no Cloudflare R2 (ADR-0014); sem e-mail* |
| `backup_time` | `05:00` | `HH:MM` 00:00–23:59 | CA-14.1, RN-07 |

Entram em `DEFAULT_SETTINGS` (`db.js`), como as chaves atuais (`INSERT OR IGNORE` ao abrir). A **senha
do e-mail não vai para o banco**: fica em `dados/segredos/email.json` (RNF-SEG-05, ADR-0005 §3). *(Superado em 21/12/2026: sem e-mail; ADR-0014.)*

## 5. Migrations 0001..0007 (planejadas, não aplicadas)

Cada arquivo roda numa transação (`BEGIN` … `COMMIT`) e grava sua linha em `schema_migrations`.
Cuidados de SQLite:
- `ALTER TABLE ADD COLUMN` aceita `NOT NULL` só com `DEFAULT` constante; não aceita `UNIQUE`/`PRIMARY KEY` (use índice).
- `ALTER TABLE DROP COLUMN` (SQLite ≥ 3.35, presente no Node 24) **falha** se a coluna está num índice,
  em FK ou em CHECK de outra coluna: o `down` apaga o índice antes.
- `PRAGMA foreign_keys` **não muda dentro de transação** (vira no-op). Nenhuma das 0001..0007 recria
  tabela, então não precisam disso (ver D1).
- `CREATE TABLE` sem `IF NOT EXISTS` nas novas: se existir, é erro de verdade e a transação volta.

**Regra do baseline (migrate.js):**
1. Se `schema_migrations` não existe **e** `students` existe → banco do protótipo: cria `schema_migrations` e grava `(1, 'baseline', AGORA)` **sem rodar** a 0001.
2. Se nenhuma das duas existe → banco novo: roda a 0001 normalmente.
3. Depois, aplica em ordem toda versão maior que `MAX(version)`.

| # | `up` | `down` |
| --- | --- | --- |
| 0001 `baseline` | O `SCHEMA` atual de `db.js` (sem a linha `PRAGMA`) + `INSERT OR IGNORE` das settings padrão | `DROP TABLE` na ordem inversa das FK: `assessment_values, assessments, measurement_types, executions, appointments, schedule_blocks, schedules, block_items, blocks, exercises, students, settings` (só em teste) |
| 0002 `auth` | Cria `auth_state` (sem colunas de backup), `auth_lockout` (+ 2 linhas), `sessions`, `devices` + `ux_devices_name_active` | `DROP TABLE devices, sessions, auth_lockout, auth_state` (leva o índice) |
| 0003 `sync` | `ALTER` em `appointments` (3 colunas) + backfill; cria `sync_ops`, `sync_conflicts`, `ix_conflicts_open` | `DROP TABLE sync_conflicts; DROP TABLE sync_ops;` e `DROP COLUMN` das 3 colunas |
| 0004 `exercise_marks` | Cria a tabela e os 3 índices | `DROP TABLE exercise_marks` (leva os índices) |
| 0005 `assessments_uid` | 3 `ADD COLUMN` + `ux_assessments_uid` | `DROP INDEX ux_assessments_uid` e depois 3 `DROP COLUMN` |
| 0006 `notifications` | Cria a tabela e `ux_notifications_open` | `DROP TABLE notifications` |
| 0007 `backup_runs` | Cria `backup_runs` + `ix_backup_runs_ok`; 4 `ADD COLUMN` em `auth_state` | `DROP TABLE backup_runs` e 4 `DROP COLUMN` em `auth_state` |

Exemplo (0003, o mais delicado):

```sql
-- up: versão por atendimento para detectar conflito de presença (RN-01, ADR-0002 §5)
ALTER TABLE appointments ADD COLUMN version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1);
ALTER TABLE appointments ADD COLUMN attendance_changed_at TEXT;
ALTER TABLE appointments ADD COLUMN attendance_changed_by TEXT;
UPDATE appointments SET attendance_changed_at = attendance_at, attendance_changed_by = 'computer'
 WHERE attendance <> 'pendente';
CREATE TABLE sync_ops ( ... ver §4.7 ... );
CREATE TABLE sync_conflicts ( ... ver §4.8 ... );
CREATE INDEX ix_conflicts_open ON sync_conflicts(entity_type, entity_id) WHERE status = 'open';

-- down
DROP TABLE sync_conflicts;   -- antes de sync_ops, por causa da FK
DROP TABLE sync_ops;
ALTER TABLE appointments DROP COLUMN attendance_changed_by;
ALTER TABLE appointments DROP COLUMN attendance_changed_at;
ALTER TABLE appointments DROP COLUMN version;
```

Teste de cada migration (QA trava): banco em memória → `up` até N → `down` de N → esquema igual ao de
N−1 (comparar `sqlite_master`) → `up` de novo funciona.

## 6. Banco do celular (IndexedDB via Dexie) — revisado em 20/12/2026: sem criptografia no app (ADR-0002 §10)

Nome do banco: `rosamaria`. ~~Criptografia conforme ADR-0004 §5–6: AES-GCM 256 com a **chave de dados**
do celular; cada registro cifrado guarda `{ iv, data }` (data = JSON cifrado).~~ *NÃO SE APLICA (20/12/2026): os registros ficam sem cifra no app.*

| Store | Chave | Em claro | Cifrado | Conteúdo |
| --- | --- | --- | --- | --- |
| `meta` | `key` (texto) | **Tudo** (só o necessário para abrir) | — | `format` (versão do formato local), ~~`kdf_salt` (PBKDF2), `key_by_code` (chave de dados trancada pelo código), `key_by_prf` + `prf_salt` (com PRF), `device_key` (`CryptoKey` não exportável, iOS < 18), `credential_id` (digital), `unlock_failures`, `locked_until` (RN-04 no celular)~~ *NÃO SE APLICA (20/12/2026): sem chaves derivadas, sem código no celular; a tentativa de login e o bloqueio são a decidir* |
| `snapshot` | `key`: `day:YYYY-MM-DD` ou `base` | Só a chave | Valor inteiro | Por dia: atendimentos, versão, presença, treinos, exercícios, parâmetros, marcações. `base`: alunos ativos (nome), tipos de medida, ~~`access_code_version`~~, `device_id`, `device_token`, `last_sync_ok_at` |
| `outbox` | `++seq` (auto-incremento) | Só `seq` (ordem de envio) | A operação inteira (`op_uid`, `kind`, `payload`…) | Fila de pendências (ADR-0002 §2). Avaliação lançada offline só existe aqui |

Regras:
- ~~`op_uid` fica cifrado: o celular decifra o lote que vai mandar e sabe o `seq` de cada um para tirar da fila.~~ *NÃO SE APLICA (20/12/2026): `op_uid` fica em claro.*
- ~~O **número de pendências** também é cifrado (CA-17.1 só depois do desbloqueio); contar `outbox` dá o número, mas a tela só mostra após desbloquear.~~ *Revisado em 20/12/2026: sem cifra; quando a tela do celular mostra o número de pendências (CA-17.1) depende da trava, a decidir.*
- `snapshot` é **substituído** a cada sincronização (dias fora de `hoje−30..hoje+14` são apagados). Sem avaliações antigas (CA-11.7, RNF-09).
- `outbox` nunca é limpa por prazo (RN-03); só sai com resultado final do servidor.
- `last_sync_ok_at` (ADR-0011): hora **do relógio do celular** em que terminou a última sincronização
  que deu certo (push sem erro + cópia gravada). Começa com a hora do registro do aparelho. O aviso
  "Este celular não sincroniza há 3 dias" (T-07.12) aparece quando `agora − last_sync_ok_at ≥ 72 h`
  (mesma função `shared/domain/device-staleness.js` do servidor), mesmo com 0 pendências; conta no sino;
  some sozinho na próxima sincronização; não tem "dispensar". Fica cifrado como o resto da `base`: o
  aviso só aparece depois do desbloqueio, como a central do celular (ADR-0004 §6).
- **Limite de 50 MB (RNF-09):** estimativa < 1 MB (cópia ~500 KB + 500 pendências ~0,5 MB). O app confere `navigator.storage.estimate()` após cada sincronização; acima de 40 MB, avisa com código `SYNC-` (não apaga pendência).

## 7. Rastreabilidade

| RF | Tabelas / colunas |
| --- | --- |
| RF-11 | `devices`, `sync_ops`, `appointments.version`, `exercise_marks.uid`, `assessments.uid/origin/received_at`; celular: `snapshot`, `outbox` |
| RF-12 | `sync_conflicts`, `appointments.version/attendance_changed_at/attendance_changed_by`, `notifications` (`conflict`) |
| RF-13 | ~~`auth_state`, `auth_lockout`~~ (superados: `users`), `sessions`, `devices.access_code_version_seen/revoked_at/name`; celular: `meta` |
| RF-14 | `backup_runs` (a redesenhar, ADR-0014), `settings` (`backup_time`), `notifications` (`backup_failed`) |
| RF-15 | `schema_migrations`, `notifications` (`update`), `backup_runs.schema_version` |
| RF-16 | `notifications` (`disk_low`), `devices.last_seen_at` |
| RF-17 | `notifications` (todos os tipos, `read_at`; `device_stale` com `devices.last_sync_at`); celular: contagem de `outbox`, `base.last_sync_ok_at` |
| RF-18 | `notifications` (`absence`), `appointments.origin_appointment_id` (resolve o aviso quando a remarcação existe) |
| RF-19 | `exercise_marks`; `executions` só leitura |

## 8. Consultas críticas e índices

| Consulta | SQL (resumo) | Índice |
| --- | --- | --- |
| Cópia do celular (hoje−30..hoje+14) | `SELECT ... FROM appointments WHERE date BETWEEN ? AND ?` + `exercise_marks WHERE appointment_id IN (...)` + `block_items` por `block_id` | `ix_appt_date` (existe), `ix_marks_appt` |
| Selo "conflito" no atendimento | `... WHERE entity_type='appointment' AND entity_id=? AND status='open'` | `ix_conflicts_open` |
| Conflitos abertos (CA-12.3) | `SELECT COUNT(*) FROM sync_conflicts WHERE status='open'` | `ix_conflicts_open` (parcial) |
| Avisos abertos / não lidos (CA-17.2) | `SELECT COUNT(*) FROM notifications WHERE resolved_at IS NULL AND dismissed_at IS NULL AND read_at IS NULL` | `ux_notifications_open` (mesmo `WHERE`) |
| Idempotência | `SELECT result, detail FROM sync_ops WHERE op_uid = ?` | PK |
| Marcação ativa | `... WHERE appointment_id=? AND block_id=? AND position=? AND undone_at IS NULL` | `ux_marks_active` |
| Celulares 72 h sem sincronizar (CA-17.4, job de 1 h) | `SELECT id, name, COALESCE(last_sync_at, created_at) AS ref FROM devices WHERE revoked_at IS NULL AND COALESCE(last_sync_at, created_at) <= ?` | nenhum (poucas linhas) |
| Último backup bom (CA-14.5) | `SELECT MAX(finished_at) FROM backup_runs WHERE status='ok'` | `ix_backup_runs_ok` |
| Última tentativa (espera 30 min após falha) | `SELECT ... FROM backup_runs ORDER BY id DESC LIMIT 1` | PK |
| Falta já remarcada (RN-01 exceção) | `SELECT 1 FROM appointments WHERE origin_appointment_id = ?` | `ux_appt_origin` (existe) |

Validar com `EXPLAIN QUERY PLAN` no banco de demonstração quando as migrations existirem. Nada além
disso: o servidor é modesto e as tabelas são pequenas.

## 9. O que entra e o que sai do backup

- **Entra:** o arquivo SQLite inteiro via `VACUUM INTO` (todas as tabelas, inclusive `schema_migrations`,
  `auth_state` com as chaves trancadas, `devices`, `sync_ops` — para a idempotência continuar valendo
  depois de restaurar — e `notifications`).
- **Entra também:** fotos dos alunos (subpasta `data/uploads/alunos/`, a implementar) e laudos da
  nutricionista, quando existirem; enviados de forma incremental para o Cloudflare R2 (ADR-0014).
- **Sai:** as **linhas** de `sessions` (`DELETE FROM sessions` na cópia temporária; a tabela fica, para o
  esquema bater com `schema_migrations`). **Fotos** (arquivos em `data/uploads`; `exercises.photo` fica
  apontando para arquivo inexistente → "sem foto"). Segredos e chaves não estão no banco e não vão.
  esquema bater com `schema_migrations`). **Fotos de exercícios e aparelhos** (`data/uploads`, fora da
  subpasta de alunos; `exercises.photo` fica apontando para arquivo inexistente → "sem foto"; a Rosa tira
  de novo). As credenciais do Cloudflare R2 (ADR-0014) e os
  certificados não estão no banco e não vão.

## 10. Dúvidas para o Arquiteto

- **D1.** ADR-0007 diz que migrations que recriam tabela "desligam e religam" `foreign_keys` dentro do
  arquivo, mas o pragma não muda dentro de transação. Sugestão: `migrate.js` aceitar uma marca no arquivo
  (ex.: `export const needsForeignKeysOff = true`) e desligar antes do `BEGIN`, rodando
  `PRAGMA foreign_key_check` antes do `COMMIT`. Não afeta 0001..0007.
- **D2.** `dropPristineFuture`: além de `exercise_marks` (obrigatório pela FK), um atendimento que teve
  presença marcada e voltou a `pendente` (`version > 1`) ou que tem conflito aberto ainda é "intocado"?
  Opção conservadora adotada aqui: considerar **tocado** se `version > 1` ou houver conflito aberto
  (não apagar). Precisa de confirmação, pois muda o comportamento atual.
- **D3.** Avaliação rejeitada fica em `sync_conflicts.device_value` (dado de saúde). Retenção adotada: a
  mesma do aluno (tabela de dados). Limpar `device_value` ao resolver como "manter"? Não decidi.
- **D4.** Backup que ficou `running` por queda de energia: proposta é, ao iniciar, marcar como `failed`
  com um código `BKP-` próprio. O código precisa entrar em `docs/suporte/codigos-de-erro.md`
  (ainda não existe).
- **D5.** `notifications.ref_type/ref_id` viraram `NOT NULL DEFAULT ''` (motivo em §4.11). Confirmar no
  OpenAPI que `ref_id` é string.

### Respostas do Arquiteto (29/11/2026, revisão do modelo)

- **D1 — aceita.** ADR-0007 corrigido: a migration que precisar recriar tabela exporta
  `needsForeignKeysOff = true`; o `migrate.js` desliga `foreign_keys` antes do `BEGIN`, roda
  `PRAGMA foreign_key_check` antes do `COMMIT` e religa depois.
- **D2 — aceita a opção conservadora.** "Intocado" passa a exigir também `version = 1`, nenhuma linha
  em `exercise_marks` (ativa ou desfeita) e nenhum conflito aberto para o atendimento. Não muda
  requisito: só evita apagar atendimento que a Rosa já mexeu. Card #28 (presença/versão) e #30
  (marcações) ajustam `dropPristineFuture`.
- **D3 — mantém `device_value`** com a mesma retenção do aluno. Apagar ao "manter" seria exclusão
  física de algo que a Rosa digitou (contra RN-E6); se um dia for preciso, novo ADR.
- **D4 — aceita.** Ao iniciar, `backup_runs` em `running` vira `failed` com código `BKP-` próprio, que
  o card #26 inclui em `docs/suporte/codigos-de-erro.md`.
- **D5 — confirmado.** `ref_id` é `string` no `openapi.yaml`; `ref_type` também.
