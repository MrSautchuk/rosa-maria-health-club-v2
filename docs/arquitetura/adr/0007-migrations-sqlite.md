# ADR-0007: Migrations versionadas e reversíveis no SQLite, sem biblioteca

**Status:** [DECISÃO PENDENTE DO ALLAN: este ADR diz "Aceito", mas o mecanismo descrito não foi implementado; ver pendencias-de-decisao.md] · **Data:** 29/11/2026 · **Requisitos:** RNF-10, RNF-11, CA-15.2, CA-14.6

**Situação real (23/12/2026):** não existe pasta `server/migrations/`, nem `migrate.js`, nem arquivos `up`/`down`, nem tabela `schema_migrations`. O que existe é `migrate(db)` em `server/migrations.js`: idempotente, roda em todo `openDb()`, e a versão fica em `PRAGMA user_version` (`SCHEMA_VERSION = 1`). A volta de versão é por backup, não por `down`. O texto abaixo é o plano de 29/11/2026, mantido como histórico.
**Cards:** #27 (cria o mecanismo), #28, #29, #30, #31, #33, #34, #35

## Contexto

Hoje o banco é criado por um texto `CREATE TABLE IF NOT EXISTS` em `server/db.js`. Isso não sabe
**mudar** tabela que já existe (o banco da Rosa já tem dados) e não diz em que versão o banco está.
A revisão de PR exige mudança de banco "versionada e reversível".

## Decisão

- Pasta `server/migrations/`, um arquivo por mudança: `0001-baseline.js`, `0002-auth.js`, ... Cada um
  exporta `up(db)` e `down(db)` com SQL explícito e um comentário em português no topo.
- Tabela `schema_migrations (version, name, applied_at)`.
- `server/migrate.js` (até ~80 linhas) aplica, em ordem, as que faltam, **cada uma numa transação**
  (RNF-10). Roda ao iniciar o servidor, antes de abrir as portas.
- **Baseline:** `0001-baseline.js` contém o esquema atual. Banco existente sem `schema_migrations`, mas
  com a tabela `students`, é marcado como "0001 aplicada" sem rodar nada.
- `down` existe e é testado nos testes de migration (o QA trava). Na atualização **não** se usa `down`: a volta é pela cópia dos dados (ADR-0006, descartado; hoje o deploy usa o backup pré-deploy, ver LEIA-ME-DEPLOY).
- SQLite do Node 22 suporta `ALTER TABLE ... DROP COLUMN`, então `down` de coluna nova é direto.
- Migration já publicada **nunca é editada**; correção = migration nova.
- `PRAGMA foreign_keys = ON` continua. Esse pragma não muda dentro de transação: a migration que precisar
  recriar tabela exporta `needsForeignKeysOff = true`, e o `migrate.js` desliga antes do `BEGIN`, roda
  `PRAGMA foreign_key_check` antes do `COMMIT` e religa depois (correção de 29/11/2026, revisão do modelo).

## Opções consideradas

| Opção | Por que não |
| --- | --- |
| Knex / Umzug / Prisma | Dependência a mais para ~80 linhas de código; Prisma traz binário nativo |
| `PRAGMA user_version` só | Não guarda nome nem data; menos claro para júnior |
| Continuar com `IF NOT EXISTS` | Não muda tabela existente |

## Consequências

**Boas:** sabe-se a versão do banco (vai no cabeçalho do backup e no manifesto do pacote); restaurar
backup antigo num sistema novo aplica o que falta.

**Ruins:** quem escreve a migration escreve o `down` à mão. Revisão do Arquiteto confere.

## Plano de migrations desta rodada (HISTÓRICO: não executado como descrito)

> Situação real em 23/12/2026: nenhuma linha desta tabela existe como arquivo. As colunas e tabelas estão em `server/migrations.js` e `server/db.js`. Ver `docs/arquitetura/modelo-de-dados.md` §4.1 e §5.

Detalhe de colunas em `docs/arquitetura/modelo-de-dados.md`.

| # | Arquivo | Card |
| --- | --- | --- |
| 0001 | `baseline` (esquema atual, sem mudança) | #27 |
| 0002 | `auth` — `auth_state`, `auth_lockout`, `sessions`, `devices` | #27 |
| 0003 | `sync` — versão no atendimento, `sync_ops`, `sync_conflicts` | #28 (#29 usa) |
| 0004 | `exercise_marks` | #30 |
| 0005 | `assessments_uid` — `uid`, `origin` em avaliações | #31 |
| 0006 | `notifications` | #33 (#34 usa) |
| 0007 | `backup_runs` + chaves do backup em `auth_state` | #35 |
