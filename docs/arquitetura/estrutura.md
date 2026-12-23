# Estrutura de pastas — Rosa Maria Health Club

Etapa 2 · 29/11/2026 · Base: ADR-0001 a ADR-0008. Mostra **onde cada coisa mora** depois desta rodada.
Marcado com `(novo)` o que ainda não existe; `(muda)` o que existe e vai mudar.

> **Revisão 23/12/2026: estrutura real.** Esta seção descreve o que está no repositório (`git ls-files`).
> O plano de 29/11/2026 (pastas `server/routes/`, `server/repositories/`, `server/migrate.js`, `server/jobs/`,
> `server/lib/`, `server/middleware/local-only.js`, `src/offline/`, `updater/`, `scripts/release/`) não foi
> criado como descrito; quando algo daquele plano for feito, entra aqui com a data.

## 1. Camadas (como está hoje)

```
telas (src/)  ──HTTP──►  rotas em server/app.js  ──►  serviços (server/services/)  ──►  SQLite (server/db.js)
                                     │                         │
                                     └──── regras puras compartilhadas (shared/domain/) ◄── telas e celular
```

| Camada | Onde | O que faz hoje |
| --- | --- | --- |
| **Rotas** | `server/app.js` | Todas as rotas `/api` (`api.get`, `api.post`...), com `ROUTE_ROLES` em `shared/domain/permissions.js` como tabela de papéis. Não há pasta `server/routes/` |
| **Middlewares** | `server/middleware/` | Sessão (`require-auth.js`), token do celular (`require-device.js`), papel (`require-role.js`), troca de senha provisória, cabeçalhos de segurança e registro de erros |
| **Serviços** | `server/services/` | Regras e SQL juntos na maioria dos arquivos. Alguns têm consultas separadas (`*-queries.js`, `marks-queries.js`, `conflict-queries.js`). Não há camada de repositórios |
| **Banco** | `server/db.js` (esquema) e `server/migrations.js` (`migrate()`) | Único lugar que abre o `node:sqlite`; `openDb()` cria o esquema e aplica `migrate()` |
| **Regras puras** | `shared/domain/` | Funções sem banco nem rede (ex.: `permissions.js`, `error-codes.js`, `session.js`, `device-staleness.js`), usadas no servidor, nas telas e no celular |

**Regra para código novo:** SQL com parâmetros (`?`); regra pura vai para `shared/domain/`; quando um serviço
existente for mexido, o SQL que ele toca pode ir para um arquivo `*-queries.js` do mesmo assunto (é o padrão
já usado em `notification-queries.js` e `conflict-queries.js`). Não criar repositórios sem decisão nova.

## 2. Árvore (como está hoje)

```
/
├── server/                           servidor Node 22 + Express (roda no computador de dev e na Oracle)
│   ├── index.js                      sobe HTTP na porta (PORT; no servidor, 3100 atrás do Caddy), abre o banco, liga backup e configurações iniciais
│   ├── app.js                        todas as rotas /api e tratador de erros; /uploads e o APK
│   ├── config.js                     variáveis de ambiente (DATA_DIR, PORT, HOST, dbFile, backup)
│   ├── db.js                         esquema base (CREATE TABLE IF NOT EXISTS), openDb(), tx(), settings padrão
│   ├── migrations.js                 migrate(): mudanças de estrutura, idempotentes; SCHEMA_VERSION (PRAGMA user_version)
│   ├── jobs/device-stale-check.js    aviso device_stale (celular 72 h sem sincronizar), ao ligar e a cada hora
│   ├── seed.js, seed-cli.js          dados de demonstração (seedDemo, clearAll) e linha de comando
│   ├── demo-assets/                  imagens de exercícios da demonstração
│   ├── middleware/                   require-auth, require-device, require-role, require-password-change, security-headers, error-log
│   └── services/
│       ├── backup/                   backup.js (VACUUM INTO, envio, retenção, agendador), crypto.js (RSA-OAEP + AES-256-GCM),
│       │                             r2-client.js (R2 por SigV4, sem SDK), errors.js, index.js
│       ├── admin-*.js, admin.js      painel do superuser: usuários, alunos, sessões, aparelhos, configurações, saúde, logs
│       ├── auth.js, login-audit.js, password-policy.js, temporary-password.js   login, senhas e auditoria de acesso
│       ├── appointments.js, schedules.js, students.js, exercises.js, blocks.js, assessments.js, exercise-marks.js, marks-queries.js
│       ├── conflicts.js, conflict-queries.js, sync-push.js, sync-snapshot.js, sync-conflicts-hook.js, sync-conflicts-wiring.js
│       ├── devices.js                nome, renomear e revogar celulares
│       ├── notifications.js, notification-queries.js   central de avisos
│       ├── dashboard.js, health.js, system.js, disk.js  painel da Rosa, saúde, versão e disco
│       ├── reschedule-suggestions.js remarcação (RF-18)
│       ├── nutritionist-settings.js  configurações do papel nutricionista
│       ├── inbody-xlsx.js            leitura da planilha InBody (.xlsx)
│       └── errors.js                 AppError (código de erro quando aplicável)
│
├── shared/domain/                    regras puras (servidor, telas e celular)
│   ├── permissions.js                ROUTE_ROLES: quem pode usar cada rota (fonte dos x-roles do contrato)
│   ├── error-codes.js                catálogo dos códigos de erro (ERROR_CODES)
│   ├── session.js                    duração do acesso por senha (30 dias)
│   ├── device-name.js, device-staleness.js   nome do celular e regra de 72 h
│   ├── notifications.js, conflict-rule.js, conflict-texts.js, reschedule-suggestions.js
│   ├── inbody-columns.js, inbody-import.js   colunas e importação da planilha InBody
│   ├── menu-por-papel.js, tela-inicial-por-papel.js   menu e tela inicial por papel
│   ├── app-lock.js, confirm-name.js, color-contrast.js, brand-fonts.js, mobile-assessment.js
│   └── attendance.js, blocks.js, evolution.js, health.js, schedule.js, time.js, training-progress.js, validation.js
│
├── src/                              telas (React + Vite + PWA): computador, nutricionista e celular
│   ├── App.jsx, main.jsx             rotas das telas e entrada
│   ├── features/                     uma pasta por tela: admin, agenda, attendance, auth, blocks, conflicts, dashboard,
│   │                                 evolution, exercises, lock, mobile, notifications, nutricionista, public, reschedule, settings, shell, students
│   ├── components/                   componentes reutilizáveis (Toast, TabBar, ui.jsx, ErrorBoundary...)
│   ├── lib/                          cliente da API (api.js), sessão, celular: sync-queue, sync-outbox, sync-loop, offline-ops,
│   │                                 local-copy, device-token, app-lock; atualização e saída da tela de erro
│   └── styles/                       CSS por tela e tokens (tokens.css, base.css)
│
├── android/                          casca Android (APK): ServerConfig e tela; gerado por scripts/build-apk.mjs
├── deploy/
│   ├── oracle/                       USADO: Caddyfile.oracle, rosa.service, atualizar.sh, publicar.ps1, backup-banco.mjs,
│   │                                 env.exemplo, journald-rosa.conf, LEIA-ME-DEPLOY.md
│   ├── Caddyfile, docker-compose.yml LEGADO DO DOCKER: não usado na Oracle (pendente de remoção, ver pendencias-de-decisao.md)
├── Dockerfile, .dockerignore         LEGADO DO DOCKER: não usado (pendente de remoção)
│
├── scripts/
│   ├── manage-users.js               usuários pela linha de comando (create, list, activate, deactivate, passwd)
│   ├── restaurar-backup.mjs          gera o par de chaves do backup e restaura um arquivo .enc (roda no computador do Allan)
│   ├── gen-openapi.mjs               NÃO RODAR: regrava o openapi.yaml; o contrato é editado à mão
│   ├── test-lock-check.mjs, dev.js, build-apk.mjs, make-icons.js, novo-keystore.ps1
│   └── windows/                      iniciar.ps1, parar.ps1, criar-atalho.ps1 (modo local de desenvolvimento)
│
├── tests/                            testes (Vitest); a trava dos testes fica em .github/test-lock.json
├── docs/
│   ├── arquitetura/                  ADRs, estrutura, padrões, openapi.yaml, modelo de dados, mapa de cards, pendências de decisão
│   ├── suporte/codigos-de-erro.md    tabela dos códigos para a Rosa e para o Allan
│   ├── spec/                         spec aprovada (aprovação 1; histórico)
│   ├── design/, designs/             UI/UX e o rascunho do portal da nutricionista
│   └── handoff/                      passagens entre etapas (histórico)
├── .github/                          workflows (ci.yml) e test-lock.json
├── .githooks/pre-push                gancho de push
├── data/                             (dev) banco e uploads; fora do Git. No servidor: /home/rosa/app/data
├── LEIA-ME.md                        leitura principal do projeto (desenvolvimento local e uso na nuvem)
└── package.json, vite.config.js, vitest.config.js, eslint.config.js
```

## 3. Onde fica cada coisa em produção (Oracle, decisão de 20/12/2026)

```
/opt/node22/                          Node 22 (usado pelo serviço)
/home/rosa/app/
  current/                            release ativa (server/, shared/, dist/, scripts/manage-users.js)
  releases/<versão>/                  até 3 releases (retenção de atualizar.sh)
  data/                               DATA_DIR: rosamaria.db (e -wal/-shm), uploads/alunos/, backups-pre-deploy/ (até 10)
  .env                                segredos e configuração (600, dono rosa); só o serviço e o superuser da máquina leem
/etc/systemd/system/rosa.service      serviço (usuário rosa, PORT 3100)
/etc/caddy/Caddyfile                  HTTPS e proxy do endereço sslip.io (o Caddy também serve outro site, do MercadoFácil)
```

Detalhes e comandos: `deploy/oracle/LEIA-ME-DEPLOY.md`.

## 4. Limites de tamanho (revisão de PR)

Arquivo até 300 linhas; função até ~30 linhas; comentário curto no topo de cada módulo dizendo o que
ele faz e qual RF atende. Se um arquivo crescer além disso, dividir por assunto (ex.: `sync/apply-op.js`
com uma função por tipo de operação).
