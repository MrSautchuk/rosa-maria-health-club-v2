# Modelo de dados — Rosa Maria Health Club

**Etapa 2 · 29/11/2026 · Autor:** database-architect (para o tech-lead) · **Base:** ADR-0002, 0003,
0004, 0005, 0007, 0008, 0010, 0011. Texto de 29/11/2026: foi um **plano**; o que vale é a revisão de 23/12/2026, logo abaixo.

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

> **REVISÃO 24/12/2026 (vínculo aparelho-profissional).** `SCHEMA_VERSION = 3`: `devices.user_id` (§4.5), acrescentada
> por `addColumnIfMissing` em `migrate()`. Banco da versão 2 sobe sem perder celular; o vínculo começa nulo.

> **REVISÃO 23/12/2026 (banco real).** O que vale é o que está em `server/db.js` e `server/migrations.js`.
> Não existe tabela `schema_migrations`, nem arquivos `0001..0007`, nem `down`: `migrate()` roda em todo início,
> é idempotente e a versão do esquema é `PRAGMA user_version` (`SCHEMA_VERSION = 3`, aparece como `schema_version`
> em `GET /system/status`). Refeitas nesta data: §1, §2, §3, §4.1, §4.4, §4.5, §4.6, §4.7, §4.10, §4.11, §4.12,
> §4.13, §5 (agora histórico), §7, §8, §9. Novas: §4.14 (tabelas que faltavam) e §4.15 (política de ids).
> Itens que dependem de decisão do Allan: `docs/arquitetura/pendencias-de-decisao.md`.

> **Revisão 29/11/2026 (ajustes da aprovação 3, ADR-0011):** `devices.name` com 1 a 30 caracteres e
> índice de nome único entre celulares ativos (§4.5); aviso `device_stale` em `notifications` (§4.11);
> hora da última sincronização que deu certo no celular (§6). Como nenhuma migration foi aplicada, as
> mudanças entram direto na 0002 e na 0006 planejadas.

## 1. Visão geral (para júnior)

1. O banco é **SQLite** (`node:sqlite`, sem dependência nativa): **um arquivo só** (`data/rosamaria.db`), modo WAL.
2. Datas com hora são **texto ISO 8601 em UTC** (`2026-11-29T08:15:00.000Z`), como hoje; datas puras são `YYYY-MM-DD` e horários `HH:MM`.
3. Registros criados no computador têm id **`INTEGER PRIMARY KEY`** (o SQLite numera sozinho).
4. Onde o **celular cria** o registro offline (marcação de exercício, avaliação, aparelho, operação), há um **UUID em `TEXT`**, gerado lá, que vira a chave de idempotência.
5. Toda mudança de esquema entra em `migrate()` (`server/migrations.js`), que é idempotente: roda em todo início sem repetir efeito. Quem muda a estrutura soma 1 em `SCHEMA_VERSION` no mesmo commit. Não há `down`; a volta é por backup (ver LEIA-ME-DEPLOY). `PRAGMA foreign_keys = ON` sempre.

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
  users ||--o{ sessions : "entra com senha"
  devices ||--o{ sync_ops : "enviou"
  sync_ops ||--o| sync_conflicts : "gerou"
  settings { TEXT key PK }
  users { INTEGER id PK }
  sessions { INTEGER id PK }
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
| `appointments` | **Sim** | `version` e `attendance_changed_by` (§4.6). A hora da presença é `attendance_at`, que já existia |
| `assessments` | **Sim** | só `uid` (§4.10). `origin` e `received_at` do plano não existem |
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

### 4.1 Versão do esquema (`PRAGMA user_version`) · RNF-10, RNF-11, CA-15.2

Não existe tabela `schema_migrations` no código (busca em `server`, `shared` e `tests`: nenhuma ocorrência).
O controle real é este:
- `migrate(db)` roda em todo `openDb()`. Cada passo confere antes de agir: `addColumnIfMissing` (colunas), `CREATE ... IF NOT EXISTS` (tabelas e índices) e `recriarTabela`/`migrateConflicts` só quando a estrutura ainda é a antiga. Rodar de novo não muda nada.
- `SCHEMA_VERSION = 2` (`server/migrations.js`) é gravado em `PRAGMA user_version`, e só sobe: um app mais antigo não rebaixa um banco já atualizado.
- Regra: quando uma mudança de estrutura entrar em `migrate()`, some 1 em `SCHEMA_VERSION` no mesmo commit. "1" é o esquema completo das migrações de 23/12/2026; "2" acrescenta a tabela `monitor_ignored_codes` (24/12/2026, §4.16).
- A versão aparece em `GET /system/status` (`schema_version`) e no painel de Configurações (Sistema).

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

### 4.4 `sessions` · RN-11, RNF-SEG-01, ADR-0012

Tabela real (`server/db.js`). Login por usuário e senha; o cookie `rm_session` carrega o token puro, que nunca é gravado.

| Coluna | Tipo | Nulo? | Padrão | CHECK | Descrição |
| --- | --- | --- | --- | --- | --- |
| `id` | INTEGER PK | não | — | — | Id interno |
| `user_id` | INTEGER FK `users(id)` | não | — | — | Dono da sessão; `ON DELETE CASCADE` |
| `token_hash` | TEXT UNIQUE | não | — | — | SHA-256 (hex) do token do cookie; o token puro não é guardado |
| `created_at` | TEXT | não | AGORA | — | Abertura (login) |
| `last_seen_at` | TEXT | não | AGORA | — | Último pedido (informativo) |
| `expires_at` | TEXT | não | — | — | Fim da sessão: login + 30 dias (`SESSION_DURATION_DAYS` em `shared/domain/session.js`) |
| `revoked_at` | TEXT | sim | — | — | Encerrada à força (superuser ou troca de senha) |

Regra vigente: a contagem começa no login e **não renova com o uso**; depois de 30 dias a senha volta a ser pedida (decisão de 21/12/2026). Não existe mais a regra de "vencida após 15 min sem uso" que este texto descrevia antes.
Índice: `ix_sessions_user` (por `user_id`). A busca principal é pelo `token_hash` (UNIQUE).

### 4.5 `devices` — 0002 · RF-11, RF-13, RF-16, CA-13.8

| Coluna | Tipo | Nulo? | Padrão | CHECK | Descrição |
| --- | --- | --- | --- | --- | --- |
| `id` | TEXT PK | não | — | `length(id) = 36` | UUID gerado no registro (`POST /api/devices`) |
| `name` | TEXT | não | — | `length(name) BETWEEN 1 AND 30 AND name = trim(name)` | Nome nos avisos, conflitos e lista. Automático no registro: `Android` ou `iPhone`, com ` 2`, ` 3`… se repetir (CA-17.5, T-12.23); renomeável no computador (`PATCH /api/devices/{id}`) |
| `token_hash` | TEXT UNIQUE | não | — | `length(token_hash) = 64` | SHA-256 do `device_token` |
| `created_at` | TEXT | não | AGORA | — | Registro |
| `last_seen_at` | TEXT | sim | — | — | Último pedido qualquer (RF-16, "visto há…") |
| `last_sync_at` | TEXT | sim | — | — | Última sincronização completa: gravada quando `GET /api/sync/snapshot` responde 200 (último passo, depois do push). Base do aviso de 3 dias (CA-11.6, CA-17.4) |
| `user_id` | INTEGER | sim | — | FK `users(id)` `ON DELETE SET NULL` | Vínculo aparelho-profissional (24/12/2026, versão 3): quem entrou no celular ou o registrou por último. Nulo = sem vínculo. Gravado por `POST /api/devices` (sessão de quem registra) e por `POST /api/auth/login` quando o corpo traz o `device_token` do celular (`vincularAparelhoPeloToken`, `server/services/devices.js`). Os pedidos de sincronização (`/api/sync/*`) só têm o token do aparelho, então não mudam o vínculo. Apagar o usuário solta o celular, sem apagá-lo |
| `access_code_version_seen` | INTEGER | sim | — | — | **Coluna morta.** Continua no banco (`DEVICES_SQL` em `server/migrations.js`), sem uso desde a remoção do código de acesso (ADR-0012). Retirar exige migração de `DROP COLUMN`: [DECISÃO PENDENTE DO ALLAN: aprovar a remoção; ver pendencias-de-decisao.md] |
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
| `version` | INTEGER | não | 0 | — | Sobe a cada mudança de presença, de qualquer origem. Quem já existia ficou com 0 |
| `attendance_at` | TEXT | sim | — | — | Hora da última mudança de presença (coluna que já existia; não há `attendance_changed_at`) |
| `attendance_changed_by` | TEXT | sim | — | — | `'computer'` ou `devices.id` (sem FK: `'computer'` não é aparelho) |

O código não faz backfill: `version` começa em 0 e `attendance_changed_by` fica nulo para o que já existia.

### 4.7 `sync_ops` · RF-11, RNF-05, RNF-08, ADR-0002 §5

Idempotência do envio do celular: uma linha por `op_uid`, com o resultado já dado. Repetir a operação devolve a resposta guardada. DDL real (`SYNC_OPS_SQL`):

| Coluna | Tipo | Nulo? | Padrão | CHECK | Descrição |
| --- | --- | --- | --- | --- | --- |
| `op_uid` | TEXT PK | não | — | `length(op_uid) = 36` | UUID da operação: chave de idempotência |
| `device_id` | TEXT FK `devices(id)` | não | — | — | Quem mandou |
| `kind` | TEXT | não | — | — | Tipo da operação (ex.: `attendance.set`, `exercise_mark.set`, `assessment.create`). Sem CHECK. Também aparece `migracao`, usado na migração de `sync_conflicts` |
| `result` | TEXT | não | — | `IN ('applied','conflict','rejected')` | Resultado final |
| `response` | TEXT | não | — | `json_valid(response)` | **Resposta** devolvida ao celular (para repetir igual). Nunca o payload: avaliação é dado de saúde |
| `received_at` | TEXT | não | AGORA | — | Hora de chegada no servidor |

Gravação em `sync_ops` e aplicação da operação na **mesma transação** (ADR-0002 §4). Sem índice extra.
Campos que o plano antigo descrevia e que **não existem**: `format`, `device_created_at`, `target_type`, `target_id`, `error_code`, `detail`. Código de erro da rejeição fica na resposta e em `sync_conflicts`.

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
| `origin` | TEXT | — | — | — | **Não existe no banco** (o plano da 0005 previa). [DECISÃO PENDENTE DO ALLAN: acrescentar ou tirar do modelo; ver pendencias-de-decisao.md] |
| `received_at` | TEXT | — | — | — | **Não existe no banco.** Mesma decisão acima |

Índice: `CREATE UNIQUE INDEX ux_assessments_uid ON assessments(uid) WHERE uid IS NOT NULL;`
(`ALTER TABLE ADD COLUMN` não aceita `UNIQUE`, por isso o índice separado.)

Idempotência: `POST /students/{id}/assessments` aceita `assessment_uid` (o mesmo uid da operação `assessment.create`
da fila). Com uid já existente, devolve a avaliação existente e não cria outra; o `sync-push` usa o mesmo uid.
Uid de outro aluno responde 409.

### 4.11 `notifications` — 0006 · RF-17, RF-18, RF-12, RF-14, RF-15, RF-16

| Coluna | Tipo | Nulo? | Padrão | CHECK | Descrição |
| --- | --- | --- | --- | --- | --- |
| `id` | INTEGER PK | não | — | — | — |
| `kind` | TEXT | não | — | `IN ('backup_failed','conflict','disk_low','update','absence','device_stale')` | Assunto. **Produtores hoje:** `conflict` (`server/services/conflicts.js`), `absence` (`notifyAbsence`) e `device_stale` (job `server/jobs/device-stale-check.js`). `backup_failed`, `disk_low` e `update` estão no CHECK, mas **não têm produtor**: backup e disco ficam no painel do superuser |
| `ref_type` | TEXT | não | `''` | — | `appointment`, `sync_conflict`, `backup`, `disk`, `app_version`, `device` |
| `ref_id` | TEXT | não | `''` | — | id do alvo (texto: pode ser número ou versão `1.4.0`) |
| `title` / `body` | TEXT | não | — | — | Texto em português (ex.: "<Aluno> faltou, remarcar?") |
| `error_code` | TEXT | sim | — | `GLOB` por área (BKP, SYNC, NET, DISK, UPD, AUTH) | Código de erro do aviso |
| `requires_action` | INTEGER | não | 0 | `IN (0,1)` | 1 = só some ao resolver (CA-17.3) |
| `created_at` | TEXT | não | AGORA | — | Data e hora do aviso (CA-17.2) |
| `read_at` / `resolved_at` / `dismissed_at` | TEXT | sim | — | — | Lido / assunto resolvido / dispensado ("não vai remarcar", CA-18.3) |

CHECKs acrescentados: `CHECK (requires_action = 0 OR dismissed_at IS NULL)` (aviso que exige ação não se
dispensa) e `CHECK (kind NOT IN ('backup_failed','conflict','device_stale') OR requires_action = 1)` (`-- RN-08`, CA-17.3, CA-17.4).

**Aviso `device_stale` (ADR-0011). Implementado (23/12/2026):** o job `server/jobs/device-stale-check.js` roda ao ligar o servidor e a cada hora (`startDeviceStaleJob`, em `server/index.js`). `server/services/devices.js` só renomeia e resolve. Resumo do comportamento:
`ref_type='device'`, `ref_id` = UUID do celular,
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

### 4.12 `backup_runs` · ADR-0014, RF-14

Histórico das execuções do backup no servidor (`BACKUP_SQL` em `server/migrations.js`). DDL real:

| Coluna | Tipo | Nulo? | Padrão | CHECK | Descrição |
| --- | --- | --- | --- | --- | --- |
| `id` | INTEGER PK AUTOINCREMENT | não | — | — | Id (não reaproveitado, §4.15) |
| `started_at` | TEXT | não | — | — | Início |
| `finished_at` | TEXT | sim | — | — | Fim (nulo enquanto `running`) |
| `status` | TEXT | não | — | `IN ('running','ok','failed')` | Resultado |
| `"trigger"` | TEXT | não | — | `IN ('schedule','catch_up','manual')` | Horário / atrasado (CA-14.3) / manual. Palavra do SQL: escrever entre aspas duplas |
| `error_code` | TEXT | sim | — | — | Código `BKP-` quando falha |
| `size_bytes` | INTEGER | sim | — | — | Tamanho do arquivo cifrado enviado |
| `photos_sent` | INTEGER | não | 0 | — | Fotos de alunos novas enviadas nesta execução |

Índice real: `ix_backup_runs_started` (`started_at`). Não existem as colunas `app_version` e `schema_version`, nem os CHECKs e o índice `ix_backup_runs_ok` que o plano antigo descrevia.
Ao iniciar, `running` que sobrou de queda vira `failed` com `BKP-901` (decisão D4, §10).

### 4.13 Chaves novas em `settings` (sem migration de esquema)

| Chave | Padrão | Validação no serviço | Origem |
| --- | --- | --- | --- |
| ~~`lan_hostname`~~ | — | **REMOVIDA** (ADR-0003 descartado) | — |
| ~~`backup_email`~~ | — | **REMOVIDA** (ADR-0005 e ADR-0010 descartados) | — |
| ~~`lan_hostname`~~ | ~~`''`~~ | ~~`''`, `rosamaria.local` ou `rosamaria.home.arpa`~~ | ~~ADR-0003~~ *DESCARTADO em 20/12/2026 (nuvem)* |
| ~~`backup_email`~~ | ~~`''`~~ | ~~e-mail válido~~ | ~~CA-14.1~~ *superado em 21/12/2026: backup no Cloudflare R2 (ADR-0014); sem e-mail* |
| `backup_time` | `03:00` (código: `server/services/backup/backup.js`) | `HH:MM` 00:00–23:59 | CA-14.1, RN-07. [DECISÃO PENDENTE DO ALLAN: 03:00 (código e openapi) ou 05:00 (spec CA-14.1); ver pendencias-de-decisao.md] |

Entram em `DEFAULT_SETTINGS` (`db.js`), como as chaves atuais (`INSERT OR IGNORE` ao abrir). A **senha
do e-mail não vai para o banco**: fica em `dados/segredos/email.json` (RNF-SEG-05, ADR-0005 §3). *(Superado em 21/12/2026: sem e-mail; ADR-0014.)*

### 4.16 `monitor_ignored_codes` — 24/12/2026 (SCHEMA_VERSION 2) · Monitoramento do superuser

Códigos de erro que o superuser mandou ignorar no semáforo do Monitoramento (botão "Ignorar este tipo de erro"). Uma linha por código; "Voltar a avisar" apaga a linha. O erro continua em `error_log` (log de Erros): a tabela só diz que o código não conta no semáforo nem dispara aviso. Sem chave estrangeira para `users`, como `audit_log`: a trilha sobrevive à exclusão de usuário.

| Coluna | Tipo | Regra |
| --- | --- | --- |
| `code` | TEXT, PK | Código do erro (ex.: `AUTH-306`, `ERRO-422`), até 32 caracteres. Erro grave nunca entra aqui: o serviço recusa (400). |
| `ignored_at` | TEXT NOT NULL | Quando foi ignorado (ISO). |
| `ignored_by` | TEXT NOT NULL | Usuário que ignorou (padrão `''`). |

Migração: `CREATE TABLE IF NOT EXISTS` dentro de `migrate()`, idempotente; `PRAGMA user_version` fica em 2. Ações na trilha de auditoria: `erro_ignorado` e `erro_volta_a_avisar`.

### 4.17 Consentimento da anamnese pública — 24/12/2026 (sem migration) · LGPD art. 8º §2º, art. 11, I

Guardado em `students.extra` (JSON já existente), na chave `anamnesis_consent`, ao lado de `anamnesis`. Não é coluna nova e não muda `SCHEMA_VERSION`.

| Campo (JSON) | Tipo | Regra |
| --- | --- | --- |
| `accepted_at` | texto ISO 8601 (UTC) | Instante do envio público em que `consent` veio `true` |
| `version` | texto | Versão do texto da caixa, 1 a 40 caracteres: letras, números, ponto e hífen (ex.: `2026-12-24-v1`) |

Só é gravado se o envio trouxer `consent: true` e `consent_version` válida; caso contrário nada é gravado e o envio segue (a API não exige a caixa). A trilha (`audit_log`) registra só a ação `anamnese_consentimento`, sem texto nem resposta de saúde. A chave fica fora da normalização de `anamnesis`, então a edição pelo profissional não a apaga.

## 5. Plano original de migrations 0001..0007 (HISTÓRICO, não implementado)

**Situação real (23/12/2026):** este plano (29/11/2026) não foi seguido. Não existem arquivos de migração, `schema_migrations`, `down` nem baseline. As mudanças estão em `migrate()` (`server/migrations.js`), idempotentes, com a versão em `PRAGMA user_version` (§4.1). Esta seção fica só como registro: não usar como referência de implementação. A decisão de estrutura (ADR-0007) está pendente de revisão: [DECISÃO PENDENTE DO ALLAN: status do ADR-0007; ver pendencias-de-decisao.md].

Para o que existe hoje, use as seções 4.x e o próprio `server/migrations.js`.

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
| RF-13 | `users`, `sessions`, `devices.revoked_at/name` (`access_code_version_seen` é coluna morta); celular: `meta` |
| RF-14 | `backup_runs` (a redesenhar, ADR-0014), `settings` (`backup_time`), `notifications` (`backup_failed`) |
| RF-15 | `PRAGMA user_version` (`SCHEMA_VERSION`), `notifications` (`update`, sem produtor hoje) |
| RF-16 | `devices.last_seen_at`; aviso de disco em `GET /system/status` (`disk_low`, sem aviso na central) |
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
| Celulares 72 h sem sincronizar (CA-17.4; job de 1 h) | `SELECT id, name, COALESCE(last_sync_at, created_at) AS ref FROM devices WHERE revoked_at IS NULL AND COALESCE(last_sync_at, created_at) <= ?` | nenhum (poucas linhas) |
| Último backup bom (CA-14.5) | `SELECT MAX(finished_at) FROM backup_runs WHERE status='ok'` | nenhum (poucas linhas) |
| Última tentativa (espera 30 min após falha) | `SELECT ... FROM backup_runs ORDER BY id DESC LIMIT 1` | PK |
| Falta já remarcada (RN-01 exceção) | `SELECT 1 FROM appointments WHERE origin_appointment_id = ?` | `ux_appt_origin` (existe) |

Validar com `EXPLAIN QUERY PLAN` no banco de demonstração quando as migrations existirem. Nada além
disso: o servidor é modesto e as tabelas são pequenas.

## 9. O que entra e o que sai do backup (como o código faz hoje)

Implementação: `server/services/backup/backup.js`. Destino: Cloudflare R2 (ADR-0014); a cópia é cifrada antes de sair do servidor (RSA-OAEP + AES-256-GCM; a chave privada nunca fica no servidor). Retenção: 30 dias.

- **Entra:** o banco inteiro, por `VACUUM INTO` (cópia consistente, conferida com `integrity_check`). Inclui `users`, `sessions`, `devices` (só o hash do token), `sync_ops` (idempotência depois de restaurar) e `notifications`.
- **Entra também:** as fotos dos alunos (subpasta `uploads/alunos`), enviadas de forma incremental (`backup_photos` guarda o que já foi enviado). Laudos da nutricionista: não há tabela nem pasta para eles hoje.
- **Não entra:** fotos de exercícios e aparelhos (ficam fora do backup), credenciais do R2, chaves e certificados (não estão no banco).
- **Não é feito hoje:** a cópia **não apaga as linhas de `sessions`** (o plano antigo previa isso). Como a cópia é cifrada e restrita ao superuser, fica registrado como ponto a revisar: [DECISÃO PENDENTE DO ALLAN: apagar sessões da cópia ou manter; ver pendencias-de-decisao.md].
- Nada é comprimido: o texto antigo do ADR-0014 dizia "comprimida" e está corrigido.

## 4.14 Tabelas que o plano não previa (existem no banco)

Conferidas no DDL real (`server/db.js` e `server/migrations.js`):

| Tabela | Para que serve | Colunas principais |
| --- | --- | --- |
| `users` | Contas de acesso (personal, nutritionist, superuser) | `id`, `username` (UNIQUE, NOCASE), `name`, `role`, `role_code` (CHECK), `password_hash`, `active`, `contact`, `last_login_at`, `must_change_password`, `created_at`, `updated_at` |
| `sessions` | Sessões de login | ver §4.4 |
| `audit_log` | Trilha de auditoria (sem FK para `users`, para sobreviver à exclusão) | `id`, `at`, `actor_user_id`, `actor_username`, `actor_role`, `action`, `target_type`, `target_id`, `detail`, `ip` |
| `error_log` | Erros registrados para o painel | `id`, `at`, `code`, `request_id`, `user_id`, `username`, `role_code`, `route`, `status`, `detail` |
| `student_restrictions` | Restrições de saúde do aluno (`contraindicated_exercise_ids` em JSON) | `id` (AUTOINCREMENT), `student_id` (FK, CASCADE), `title`, `region`, `severity` (`atencao`/`alta`), `notes`, `contraindicated_exercise_ids`, `active`, `created_at`, `updated_at` |
| `anamnesis_invites` | Convite de anamnese para o aluno preencher | `id` (AUTOINCREMENT), `student_id` (FK, CASCADE), `token_hash` (UNIQUE), `created_at`, `expires_at`, `used_at`, `revoked_at` |
| `execution_items` | Execuções por item do treino (histórico) | `id` (AUTOINCREMENT), `appointment_id` (FK, CASCADE), `block_id`, `block_item_id`, `exercise_id`, `done_at`; `UNIQUE (appointment_id, block_id, block_item_id)` |
| `appointment_item_overrides` | Ajuste de séries/repetições/carga de um item num atendimento | PK (`appointment_id`, `block_id`, `block_item_id`); `exercise_id`, `sets`, `reps`, `load`, `rest`, `updated_at` |
| `session_feedback` | Percepção da aula (RPE e dor) por atendimento | PK `appointment_id` (FK, CASCADE); `student_id`, `rpe` (1–10), `pain_level` (`nenhuma`/`leve`/`moderada`/`forte`), `pain_region`, `notes`, `updated_at` |
| `backup_photos` | Fotos de alunos já enviadas ao R2 | PK `rel_path`; `sent_at`, `size_bytes` |
| `backup_runs` | Ver §4.12 | — |

Dados de saúde nestas tabelas (restrições, anamnese, percepção de dor) seguem a regra de retenção da tabela de dados do aluno (ver D3).

## 4.15 Política de ids: nunca reaproveitados

Decisão de 22/12/2026 (Allan): id de registro apagado não volta, para que uma operação antiga do celular não caia num registro novo. Implementação: `IDS_NUNCA_REAPROVEITADOS` em `server/migrations.js` aplica `AUTOINCREMENT` a estas tabelas (e `backup_runs` já nasce com ele):

- Com `AUTOINCREMENT` (12): `students`, `student_restrictions`, `anamnesis_invites`, `appointments`, `schedules`, `executions`, `execution_items`, `assessments`, `exercise_marks`, `sync_conflicts`, `notifications`, `backup_runs`.
- Sem `AUTOINCREMENT`, o SQLite reaproveita o maior id livre: `users`, `exercises`, `blocks`, `block_items`, `schedule_blocks`, `measurement_types`, `assessment_values`, `audit_log`, `error_log`, `sessions`. Não se aplica a: `devices` (UUID), `settings` (chave), `backup_photos` (caminho), `session_feedback` e `appointment_item_overrides` (chave composta).
- A decisão pede que o id não volte. Se vale também para `users`, `exercises`, `blocks`, `measurement_types`, `audit_log` e `error_log`: [DECISÃO PENDENTE DO ALLAN: estender a regra a estas tabelas; ver pendencias-de-decisao.md].

## 4.16 Código interno e data de nascimento do aluno (SCHEMA_VERSION 4, 31/12/2026)

Decisão D4 do portal da nutricionista (`docs/spec/portal-nutricionista.md`): sem CPF, o aluno tem o código `RM-XXXX`.

| Coluna | Tipo | Regra |
| --- | --- | --- |
| `students.internal_code` | TEXT, único (`ux_students_internal_code`) | Formato `RM-` + número com 4 dígitos no mínimo (`RM-0001`, `RM-10000`). Nunca editável pela API. |
| `students.birth_date` | TEXT NULL | Data ISO `AAAA-MM-DD`, data real, não futura. Vazio ou nulo limpa o campo. |

- **Migração (`server/migrations.js`):** `addColumnIfMissing` para as duas colunas; depois `fillMissingInternalCodes` dá código a quem não tem, na ordem dos ids; por último o índice único. Rodar de novo não muda nada.
- **Contador (`server/student-codes.js`):** o último número usado fica em `settings` (chave `student_code_last`). O próximo código é `max(contador, maior código atual) + 1`, dentro da mesma transação do INSERT em `createStudent`. Assim, o código de um aluno excluído nunca volta a ser usado.
- **Onde aparece:** nas respostas de aluno (a linha inteira vai no `SELECT *`) e no snapshot do celular (`students`: id, nome, código e data de nascimento, só ativos).

## 10. Dúvidas para o Arquiteto

- **D1.** ADR-0007 diz que migrations que recriam tabela "desligam e religam" `foreign_keys` dentro do
  arquivo, mas o pragma não muda dentro de transação. Sugestão: `migrate.js` aceitar uma marca no arquivo
  (ex.: `export const needsForeignKeysOff = true`) e desligar antes do `BEGIN`, rodando
  `PRAGMA foreign_key_check` antes do `COMMIT`. Não afeta 0001..0007. (Hoje o código faz isso dentro de `recriarTabela` e `rebuildConflicts`, em `server/migrations.js`, sem marca no arquivo.)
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
