# Mapa dos cards (Taiga #26–#38) → arquivos, contratos e tabelas

> **DOCUMENTO HISTÓRICO (aviso de 20/12/2026).** Este mapa é da sprint antiga (cards #26–#38), que foi
> encerrada e deve ser ignorada. Os cards vigentes estão no Taiga, na sprint "Rosa v2 — nova fase". Muitas
> linhas abaixo citam coisas **removidas**: nome fixo `rosamaria.local`, mDNS, certificado próprio,
> `GET /info`, `PUT /system/lan-hostname`, firewall e pendrive. Marcadas como DESCARTADO onde aparecem.
> Planos atuais: ADR-0001, 0002, 0009, 0012, 0013 e 0014.

Etapa 2 · 29/11/2026. Para cada card: o que ele cria ou muda. Rotas = `docs/arquitetura/openapi.yaml`
(prefixo `/api`); tabelas = `docs/arquitetura/modelo-de-dados.md`; migrations = ADR-0007.

**Revisão 29/11/2026 (ajustes da aprovação 3, lacunas G1–G5 do `docs/design/pacote-front.md` §10):**
mudou o escopo de #27 (nome automático, renomear, trava imediata), #28 (hora da última sincronização,
abertura em 3 s), #32 (PBKDF2 calibrado), #33 (aviso de 3 dias) e #35 (senha do e-mail com o código de
recuperação). ADRs 0009, 0010 e 0011. A ordem dos cards não muda.

## Ordem sugerida

`#26` → `#27` → `#28` → `#30` → `#29` → `#31` → `#33` → `#34` → `#35` → `#32` → `#37` → `#36` → `#38`

Motivo: #26 é pré-requisito dos testes (RN-06). #27 cria migrations, middlewares e divide `app.js` em
`routes/` (todo o resto depende). Sincronização (#28) antes de exercício (#30), conflito (#29) e
avaliação (#31), que são tipos de operação dela. Central (#33) antes de falta (#34) e backup (#35), que
criam avisos. #32 e #37 dependem da infraestrutura do estúdio (nome na rede). #36 empacota tudo. #38
fecha a matriz.

## Cards

| Card | Requisitos | Migrations / tabelas | Rotas (openapi.yaml) | Arquivos principais |
| --- | --- | --- | --- | --- |
| **#26** Códigos de erro | RN-06, CA-16.3 | — | — (schema `ErrorCode`, campo `code` de `AppError`) | `docs/suporte/codigos-de-erro.md` (incluir os códigos pedidos nos ADRs: ~~mDNS bloqueado~~ *(superado, sem rede local)*, backup `running` interrompido, armazenamento do celular > 40 MB, operação rejeitada por motivo) |
| **#27** ~~Código de acesso~~ Login por usuário e senha (ADR-0012) | RF-13 (13.1–13.6, 13.8), CA-13.2 (trava ao abrir do zero e após 5 min fora, ADR-0009; antes: trava imediata), CA-17.5, RN-04, RN-05, RN-11, RNF-SEG-01/02/05 | 0001 `baseline`, 0002 `auth`: `auth_state`, `auth_lockout`, `sessions`, `devices` (+ `ux_devices_name_active`, nome 1–30); `schema_migrations` | `GET /auth/status`, `POST /auth/setup`, `/auth/unlock`, `/auth/lock`, `/auth/verify`, `/auth/access-code/rotate`, `/auth/recover`; `GET /devices`, `POST /devices` (`platform` → nome automático), **`PATCH /devices/{deviceId}`** (renomear), `DELETE /devices/{deviceId}` | `server/migrate.js`, `server/migrations/0001…0002`, `server/middleware/{require-auth,local-only,error-handler}.js`, `server/routes/*` (divisão de `app.js`), `server/services/{auth,devices}.js`, `server/repositories/{auth,devices}.js`, `shared/domain/{access-code,device-name}.js`, `src/features/auth/` (trava ao abrir do zero e após 5 min fora, ADR-0009 §1; antes: ao ir para segundo plano, §3), `src/features/settings/` (`RenameDeviceDialog`), `src/lib/api.js`; porta HTTP só loopback (ADR-0003 §3) |
| **#28** Dados no celular e sincronização | RF-11 (11.1–11.6), RN-02, RN-03, RNF-04/05/07 (3 s com desbloqueio, ADR-0009)/08/09/10, RNF-SEG-03 | 0003 `sync`: `appointments.version/attendance_changed_at/attendance_changed_by`, `sync_ops`, `sync_conflicts`; ajuste de `dropPristineFuture` (D2) | `GET /sync/snapshot` (grava `devices.last_sync_at`), `POST /sync/push` (`attendance.set`); `PUT /appointments/{id}/attendance` passa a subir `version` | `server/services/sync/{push,apply-op,snapshot}.js`, `server/repositories/{sync-ops,appointments}.js`, `shared/domain/{sync-ops,offline-capabilities,kdf-calibration}.js`, `src/offline/{local-db,crypto,outbox,sync-client,connection}.js` (cópia em pedaços por dia; decifrar hoje primeiro; `last_sync_ok_at`; sincronizar só depois do atendimento na tela), `src/features/mobile/`, `vite.config.js` (tirar cache `NetworkFirst` da API: dado do celular vem do Dexie cifrado); dependência `dexie` |
| **#29** Conflitos | RF-12, RN-01 | usa `sync_conflicts`, `notifications` (`conflict`, quando #33 existir) | `GET /conflicts`, `POST /conflicts/{id}/resolve`; `AppointmentView.has_open_conflict`; `Dashboard.conflicts_open` | `shared/domain/conflict-rule.js`, `server/services/conflicts.js`, `server/repositories/conflicts.js`, `src/features/conflicts/`, `src/features/dashboard/` |
| **#30** Exercício por exercício | RF-19, RN-12 (substitui RF-07) | 0004 `exercise_marks`; `executions` só leitura | `POST /appointments/{id}/exercise-marks`, `POST /exercise-marks/{uid}/undo`; op `exercise_mark.set/undo`; `AppointmentView.blocks[].items[].mark`, `done_count/total_count/completed`; **remove** `POST /appointments/{id}/executions` e `/executions/{id}/revert` | `shared/domain/training-progress.js`, `server/services/exercise-marks.js`, `server/repositories/exercise-marks.js`, `server/services/sync/apply-op.js`, `server/services/{appointments,students,dashboard}.js`, `src/features/mobile/` (checklist; sai "Marcar treino como realizado"), histórico do aluno |
| **#31** Avaliação pelo celular | CA-11.7, RN-02 | 0005 `assessments_uid`: `uid`, `origin`, `received_at` | op `assessment.create` em `POST /sync/push`; `Snapshot.students`, `Snapshot.measurement_types` | `server/services/sync/apply-op.js`, `server/services/assessments.js`, `src/features/mobile/` (formulário offline), `src/offline/outbox.js` |
| **#32** [DESCARTADO em parte: ver aviso no topo] Digital no celular | CA-13.7, RN-11, RNF-SEG-03, RNF-07 | — (só celular: store `meta`, com `kdf_iterations`, ADR-0009) | `PUT /system/lan-hostname`, `GET /info` (`phone_url`) | `src/offline/unlock.js` (WebAuthn, PRF ou chave não exportável), `src/features/auth/`; `server/certs.js` (dois nomes, CA refeita só se a lista mudar), `server/mdns.js`; dependência `multicast-dns`. **Escolha final do nome depende da infra do estúdio** |
| **#32** Digital no celular | CA-13.7, RN-11, RNF-SEG-03, RNF-07 | — (só celular: store `meta`, com `kdf_iterations`, ADR-0009) | `PUT /system/lan-hostname`, `GET /info` (`phone_url`) | `src/offline/unlock.js` ~~(WebAuthn, PRF ou chave não exportável)~~ (revisado em 20/12/2026 pelo ADR-0009: sem WebAuthn; digital e PIN ficam na casca Android), `src/features/auth/`; `server/certs.js` (dois nomes, CA refeita só se a lista mudar), `server/mdns.js`; dependência `multicast-dns`. **Escolha final do nome depende da infra do estúdio** |
| **#33** Central de notificações | RF-17, CA-17.4 | 0006 `notifications` (tipo `device_stale`) | `GET /notifications`, `POST /notifications/{id}/read`, `/dismiss` (409 em `device_stale`); `Dashboard.notifications_unread`; `Device.stale`; resolve `device_stale` no `GET /sync/snapshot` e no `DELETE /devices/{deviceId}` | `server/services/notifications.js`, `server/repositories/notifications.js`, `server/jobs/device-stale-check.js` (1 h), `shared/domain/device-staleness.js`, `src/features/notifications/`; no celular, contagem da `outbox` (CA-17.1) e aviso local de 3 dias por `last_sync_ok_at` (ADR-0011 §4) |
| **#34** Falta → remarcar? | RF-18, RN-09, RN-E1, RN-E3 | usa `notifications` (`absence`), `appointments.origin_appointment_id` | `GET /appointments/{id}/reschedule-suggestions`; `POST /appointments/{id}/reschedule` resolve o aviso; `POST /notifications/{id}/dismiss` = "não vai remarcar" | `shared/domain/reschedule-suggestions.js`, `server/services/reschedule.js`, `server/services/appointments.js` (falta cria aviso, inclusive vinda do celular), `src/features/reschedule/` |
| **#35** ~~Backup por e-mail~~ Backup em outra hospedagem, Cloudflare R2 (ADR-0014) | RF-14, RN-07, RN-08, RNF-15, RNF-SEG-04/05 | 0007 `backup_runs` + `auth_state.backup_*`; settings ~~`backup_email`~~, `backup_time` | `GET /backup`, `PUT /backup/settings` (só e-mail e horário), ~~**`POST /backup/password`** (código de recuperação, ADR-0010)~~ *(superado, ADR-0014)*, `POST /backup/run`, `POST /backup/restore`; `Dashboard.backup_alert` | `server/services/backup/{create-file,restore,scheduler,schedule-rule}.js, ~~send-email, mail-password~~ *(superados, ADR-0014)*`, `server/jobs/backup-check.js`, `server/lib/secrets-file.js`, `server/repositories/backup-runs.js`, `src/features/settings/`; ~~dependência `nodemailer`~~ *(superada, ADR-0014)*. Chaves do backup geradas no `POST /auth/setup` (#27 deixa o gancho) |
| **#36** [DESCARTADO: pendrive] Atualização por pendrive | RF-15, RNF-11, RNF-SEG-07 | `schema_migrations` (versão no manifesto); `notifications` (`update`) | `GET /health` (versão) | `updater/{main,verify-package,install,rollback,messages}.js`, `scripts/release/montar-pacote.js`, `scripts/windows/iniciar.ps1` (lê `versao-atual.txt`), `server/services/system.js` (lê `atualizacao-resultado.json`) |
| **#37** [DESCARTADO em parte: ver aviso no topo] Avisos de ambiente | RF-16 (16.1, 16.2, 16.4), RNF-06 | `notifications` (`disk_low`), `devices.last_seen_at`, settings `lan_hostname` | `GET /system/status`, `GET /health`, `GET /info`; `Dashboard.disk_low` | `server/services/system.js`, `server/jobs/disk-check.js`, `src/offline/connection.js` (NET- após 2 min), `scripts/windows/liberar-firewall.ps1` (+ UDP 5353) |
| **#38** Matriz de ambientes | RNF-01, 02, 03, 13, 14 | — | — (todas as telas) | `tests/` (QA), `src/styles/`; sem código de servidor |

## Rastreabilidade RF → contrato → tabela

| RF | Contrato (openapi.yaml) | Tabelas / colunas |
| --- | --- | --- |
| RF-11 | `/sync/snapshot`, `/sync/push`, `/devices` | `devices`, `sync_ops`, `appointments.version`; celular: `snapshot`, `outbox` |
| RF-12 | `/conflicts`, `/conflicts/{id}/resolve`, `PushResult.conflict_id` | `sync_conflicts`, `appointments.attendance_changed_*` |
| RF-13 | `/auth/*`, `/devices`, `PATCH`/`DELETE /devices/{deviceId}` | `auth_state`, `auth_lockout`, `sessions`, `devices` |
| RF-14 | `/backup`, `/backup/settings`, `/backup/password`, `/backup/run`, `/backup/restore` | `backup_runs`, `auth_state.backup_*`, `auth_lockout` (`recovery`), settings `backup_*` |
| RF-15 | `/health`, `/system/status` | `schema_migrations`, `notifications` (`update`) |
| RF-16 [`/info` e `/system/lan-hostname` DESCARTADOS] | `/system/status`, `/info`, `/system/lan-hostname`, `/health` | `notifications` (`disk_low`), `devices.last_seen_at`, settings `lan_hostname` |
| RF-17 | `/notifications`, `/notifications/{id}/read`, `/dismiss`, `Device.stale` | `notifications` (inclui `device_stale`), `devices.last_sync_at` |
| RF-18 | `/appointments/{id}/reschedule-suggestions`, `/appointments/{id}/reschedule` | `notifications` (`absence`), `appointments.origin_appointment_id` |
| RF-19 | `/appointments/{id}/exercise-marks`, `/exercise-marks/{uid}/undo`, op `exercise_mark.*` | `exercise_marks` |
