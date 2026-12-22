# Estrutura de pastas — Rosa Maria Health Club

Etapa 2 · 29/11/2026 · Base: ADR-0001 a ADR-0008. Mostra **onde cada coisa mora** depois desta rodada.
Marcado com `(novo)` o que ainda não existe; `(muda)` o que existe e vai mudar.

## 1. Camadas (regra única)

```
telas (src/)  ──HTTP──►  rotas (server/routes/)  ──►  serviços (server/services/)  ──►  repositórios (server/repositories/)  ──►  SQLite
                                     │                         │
                                     └──── regras puras compartilhadas (shared/domain/) ◄── celular offline (src/offline/)
```

| Camada | Pode | Não pode |
| --- | --- | --- |
| **Rota** | Ler parâmetros, chamar **um** serviço, devolver JSON | Regra de negócio, SQL |
| **Serviço** | Regras do servidor, transação (`tx`), chamar repositórios e `shared/domain` | SQL direto (em código novo), `req`/`res` do Express |
| **Repositório** | SQL com parâmetros (`?`), converter linha ↔ objeto | Regra de negócio, decidir mensagem para a Rosa |
| **shared/domain** | Funções puras (entrada → saída), usadas no servidor, nas telas e no celular | Banco, rede, `Date.now()` escondido (recebe a hora por parâmetro) |

**Código que já existe:** os serviços atuais (`server/services/*.js`) têm SQL dentro. Não é preciso
reescrever tudo de uma vez: **quando um card mexer num serviço, o SQL que ele tocar sai para o
repositório do mesmo assunto.** Código novo já nasce nas três camadas.

## 2. Árvore

```
/
├── server/                         servidor (Node + Express), roda no computador
│   ├── index.js            (muda)  liga HTTP na porta configurada (HTTPS só no Caddy), roda migrations, liga jobs
│   ├── app.js              (muda)  monta o Express: middlewares, routes/, tratador de erros (fica < 120 linhas)
│   ├── config.js           (muda)  variáveis de ambiente (DATA_DIR, portas, versão)
│   ├── db.js               (muda)  abre o banco, tx(), settings; único lugar que importa node:sqlite
│   ├── migrate.js          (novo)  aplica migrations em ordem, uma transação cada (ADR-0007)
│   ├── migrations/         (novo)  0001-baseline.js … 0007-backup-runs.js, cada um com up/down
│   ├── certs.js            (removido em 20/12/2026: sem rede local; HTTPS é do Caddy na VPS, ADR-0003 substituído)
│   ├── mdns.js             (removido em 20/12/2026: sem rede local, nome fixo não é usado)
│   ├── lib/                (novo)  utilidades sem regra: log.js (padrão de logs), secrets-file.js (lê/grava segredos com icacls)
│   ├── middleware/         (novo)  require-auth.js (sessão ou device token), local-only.js (só loopback), error-handler.js
│   ├── routes/             (novo)  um arquivo por assunto, fino: auth.js, devices.js, sync.js, conflicts.js,
│   │                               notifications.js, backup.js, system.js, appointments.js, students.js,
│   │                               exercises.js, blocks.js, schedules.js, assessments.js, settings.js
│   ├── services/           (muda)  regras do servidor
│   │   ├── errors.js               AppError (já existe; ganha o campo code)
│   │   ├── auth.js         (novo)  códigos, tentativas, sessões (ADR-0004)
│   │   ├── devices.js      (novo)  registro (nome automático), renomear e revogação de celulares (ADR-0011)
│   │   ├── sync/           (novo)  push.js (lote + idempotência), apply-op.js (um tipo por função), snapshot.js
│   │   ├── conflicts.js    (novo)  grava e resolve conflitos (RF-12)
│   │   ├── exercise-marks.js (novo) marcar/desmarcar exercício (RF-19)
│   │   ├── notifications.js (novo) cria, lê, resolve, dispensa avisos (RF-17)
│   │   ├── reschedule.js   (novo)  sugestões de remarcação (RF-18), usa shared/domain
│   │   ├── backup/         (novo)  create-file.js, ~~send-email.js~~ upload-r2.js (ADR-0014), restore.js, scheduler.js, schedule-rule.js,
│   │   │                           ~~mail-password.js (troca da senha com o código de recuperação, ADR-0010)~~ (superado, ADR-0014)
│   │   ├── system.js       (novo)  disco, versão, resultado da atualização
│   │   └── appointments.js, students.js, … (existentes)
│   ├── repositories/       (novo)  SQL por assunto: auth.js, devices.js, sync-ops.js, conflicts.js,
│   │                               exercise-marks.js, notifications.js, backup-runs.js, appointments.js …
│   └── jobs/               (novo)  tarefas periódicas: backup-check.js (5 min), disk-check.js (30 min),
│                                   device-stale-check.js (1 h, aviso de 3 dias, ADR-0011)
│
├── shared/domain/                  regras puras usadas no servidor, nas telas e no celular offline
│   ├── attendance.js, blocks.js, evolution.js, schedule.js, time.js, validation.js   (existentes)
│   ├── access-code.js      (novo)  formatos RN-05 e espera RN-04
│   ├── device-name.js      (novo)  nome automático Android/iPhone (+ " 2") e regra 1–30 caracteres (CA-17.5)
│   ├── device-staleness.js (novo)  72 h sem sincronizar (CA-17.4), servidor e celular
│   ├── kdf-calibration.js  (novo)  iterações do PBKDF2 pelo tempo medido no celular (ADR-0009)
│   ├── conflict-rule.js    (novo)  quem vence (RN-01 + exceção da falta remarcada)
│   ├── training-progress.js (novo) andamento "X/Y exercícios" e treino realizado (RN-12)
│   ├── reschedule-suggestions.js (novo) até 3 horários (RN-09)
│   ├── sync-ops.js         (novo)  formato das operações, validação, formatos aceitos
│   └── offline-capabilities.js (novo) o que o celular faz sem o computador (RN-02, CA-11.5)
│
├── src/                            telas (React + Vite + PWA), computador e celular
│   ├── App.jsx, main.jsx   (muda)  rotas das telas novas; bloqueio por inatividade
│   ├── lib/api.js          (muda)  cliente HTTP; lê o campo code dos erros
│   ├── offline/            (novo)  só no celular, sem React dentro:
│   │   ├── local-db.js             Dexie: stores meta, snapshot, outbox
│   │   ├── crypto.js               Web Crypto: chave de dados, PBKDF2 calibrado, cifrar/decifrar registro
│   │   ├── unlock.js               digital e PIN ficam na casca Android (revisado em 20/12/2026, ADR-0009; antes: código e digital com WebAuthn e PRF)
│   │   ├── outbox.js               enfileirar operação antes de mostrar o ✓
│   │   ├── sync-client.js          push → snapshot, a cada 30 s/ao abrir/ao reconectar; grava last_sync_ok_at
│   │   └── connection.js           conectado / sem computador, NET- após 2 min
│   ├── features/
│   │   ├── auth/           (novo)  ~~configuração inicial, código, recuperação, troca de código~~ login e senha (ADR-0012)
│   │   ├── conflicts/      (novo)  lista e conferência de conflitos
│   │   ├── notifications/  (novo)  central de avisos (computador e celular)
│   │   ├── reschedule/     (novo)  "remarcar?" com sugestões e agenda verde/vermelha
│   │   ├── settings/       (muda)  + backup, endereço do celular, aparelhos, restauração
│   │   ├── mobile/         (muda)  checklist por exercício (sai "Marcar treino como realizado")
│   │   └── …               (existentes)
│   ├── components/                 componentes visuais reutilizáveis
│   └── styles/                     CSS (tokens do DESIGN.md)
│
├── updater/                (novo)  atualizador por pendrive, Node puro (ADR-0006):
│                                   main.js, verify-package.js, install.js, rollback.js, messages.js
├── scripts/
│   ├── windows/            (muda)  iniciar.ps1 lê versao-atual.txt; liberar-firewall.ps1 removido em 20/12/2026 (sem rede local)
│   └── release/            (novo)  montar-pacote.js (monta e assina; chave privada fora do repositório)
│
├── tests/                          TRAVADA pelo QA (test-lock). Dev não altera, não apaga, não pula
│   ├── domain.test.js, services.test.js  (existentes)
│   └── …                           unit/, integration/, migrations/, sync/, e2e/ conforme o QA definir
│
├── public/                         ícones e favicon
├── docs/
│   ├── spec/                       spec aprovada (aprovação 1)
│   ├── arquitetura/                este pacote: ADRs, estrutura, padrões, openapi.yaml, modelo de dados
│   ├── suporte/codigos-de-erro.md  (novo, card #26) lista RN-06
│   ├── design/                     UI/UX
│   └── handoff/                    passagens entre etapas
│
├── data/                           (dev) banco e fotos (sem certificados locais desde 20/12/2026). Fora do Git. Na Rosa: C:\RosaMaria\dados
└── deploy/                         Docker/Caddy da demonstração em VPS. Fora do escopo do estúdio (sem Docker); não usar
```

## 3. Instalação no computador da Rosa (ADR-0006)

```
C:\RosaMaria\
  versoes\<versão>\app\ + runtime\   código e Node portátil
  versao-atual.txt                    versão que o atalho abre
  atualizador\  chaves\               atualizador instalado e chave pública
  dados\                              DATA_DIR: rosamaria.db, uploads\, segredos\ (icacls); certs\ removido em 20/12/2026
  copias\                             cópias antes de cada atualização e restauração
```

## 4. Limites de tamanho (revisão de PR)

Arquivo até 300 linhas; função até ~30 linhas; comentário curto no topo de cada módulo dizendo o que
ele faz e qual RF atende. Se um arquivo crescer além disso, dividir por assunto (ex.: `sync/apply-op.js`
com uma função por tipo de operação).
