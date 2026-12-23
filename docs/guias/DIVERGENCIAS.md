# Divergências entre o código e as decisões

Lista do que continua divergente no código deste branch (`docs/guias-nuvem`), conferido em 23/12/2026.
Já corrigidos e tirados desta lista: o botão Sair da tela de erro com a opção "Sair e apagar"; o aviso
`device_stale` (job em `server/jobs/device-stale-check.js`); o roteiro de deploy (`deploy/oracle/LEIA-ME-DEPLOY.md`,
reescrito e usado como fonte); a versão do banco no painel. As decisões que dependem do Allan estão em
`docs/arquitetura/pendencias-de-decisao.md`; aqui ficam os pontos de código.

Cada item diz: **o que o código faz** (arquivo), **o que a decisão diz** e **sugestão**.

## Alta prioridade

### 1. Trava de 15 minutos no computador não existia (RESOLVIDO em 23/12/2026)

- **Decisão do Allan (23/12/2026):** implementar a trava. `docs/spec/regras-de-negocio.md`, RN-11 ("computador
  bloqueia após 15 min sem uso") e ADR-0015 §10 valem.
- **Resolução:** implementada em 23/12/2026. Antes, só o celular travava (`src/features/lock/AppLockGate.jsx`). No computador, ao travar, a sessão é encerrada e o login mostra "Usuário bloqueado por ociosidade." (T-30, sem tela de senha).

### 2. Configurações da Rosa: apagar dados fica acessível à Rosa (RESOLVIDO em 23/12/2026)

- **Decisão do Allan (23/12/2026):** "Apagar tudo e começar do zero" e "Restaurar demonstração" são só do
  superuser. Saíram da tela da Rosa e foram para Administração > Configurações > Sistema, com digitação de frase.
  Em produção essas duas ações não existem: a tela esconde o card e o servidor responde 404. Só em desenvolvimento.
- **Código:** `shared/domain/permissions.js` (`POST /demo/reset` e `/demo/clear` = `superuser`);
  `src/features/admin/AdminSettingsPage.jsx` (`DataActions`).
- **Pendência:** aprovação do Allan dos textos em `docs/design/textos-da-interface.md` (T-29), já com a linha de produção.

## Média prioridade

### 3. Gerador do OpenAPI ainda tem o modelo de código de acesso

- **Código:** `scripts/gen-openapi.mjs` define `/auth/setup`, `/auth/unlock`, `/auth/access-code/rotate` e
  `/auth/recover`, com `access_code` nos schemas.
- **Decisão:** ADR-0012 e a nota do topo de `docs/arquitetura/openapi.yaml` dizem que essas rotas saíram.
  O yaml diz "GERADO"; a regra do projeto diz "editado à mão".
- **Risco:** rodar o gerador reintroduz o modelo abandonado.
- **Sugestão:** aposentar o gerador ou pôr aviso "NÃO RODAR" (`pendencias-de-decisao.md`, operacionais).

### 4. Resíduo do código de acesso no sincronismo

- **Código:** `server/services/sync-push.js` e `server/services/sync-snapshot.js` devolvem
  `access_code_version: 0`; `server/migrations.js` tem a coluna `access_code_version_seen`.
- **Decisão:** ADR-0012. Remoção proposta em `pendencias-de-decisao.md`, item 5.

### 5. Sincronização: ADR-0002 diz uma coisa e o código faz outra

- **Autenticação do celular:** ADR-0002 §4 diz que `/api/sync/*` exige login e papel `personal`. O código usa
  **token de aparelho** (`requireDevice`), conforme ADR-0011. O texto do ADR-0002 não foi revisado.
- **Armazenamento:** ADR-0002 §1 diz IndexedDB. A fila fica no **localStorage** (`src/lib/sync-outbox.js`,
  com a pendência anotada no próprio arquivo), com espelho em IndexedDB (`src/lib/bg-sync-store.js`, ADR-0016).
- **Sugestão:** nota de revisão no ADR-0002.

### 6. Destinos de aviso apontam para telas que não existem

- **Código:** `shared/domain/notifications.js` manda `backup_failed` para `/configuracoes/backup`,
  `device_stale` para `/configuracoes/celular?celular=...`, `disk_low` e `update` para `/configuracoes/sistema`.
  `src/App.jsx` só tem `/configuracoes`, sem subrotas. O aviso `device_stale` já é criado, então o botão
  **Ver celulares** da central cai numa tela de "não encontrada".
- **Sugestão:** apontar para `/configuracoes` (a seção de celulares existe ali) ou criar as subrotas.

### 7. Docker e Node 24 restaram no repositório (RESOLVIDO em 23/12/2026)

- **Código (antes):** `Dockerfile` (`FROM node:24-alpine`), `.dockerignore`, `deploy/Caddyfile` e
  `deploy/docker-compose.yml`.
- **Decisão:** ADR-0013 item 11: deploy **sem Docker**, Node **22** em `/opt/node22`.
- **Resolução:** os quatro arquivos foram removidos em 23/12/2026, por decisão do Allan
  (`pendencias-de-decisao.md`, item 8).

### 8. ADR-0014 fala em cron na máquina; o código usa agendador interno

- **Código:** `server/services/backup/backup.js` (`startBackupScheduler`): verificação a cada minuto dentro do
  processo do Node, chamada por `server/index.js`. Não há cron.
- **Decisão:** ADR-0014 §1 ("um cron na máquina da Oracle").
- **Sugestão:** trocar a frase do ADR-0014 pela descrição real (é só texto).

## Baixa prioridade

### 9. Versão do banco: o LEIA-ME diz "Saúde", o código mostra em "Sistema"

- **Código:** `src/features/admin/AdminSettingsPage.jsx` (aba **Sistema**, "Versão do banco"). A aba **Saúde do
  sistema** (`HealthPage.jsx`) mostra só a versão instalada do app.
- **Documento:** `deploy/oracle/LEIA-ME-DEPLOY.md` (seção 5) diz que a Saúde mostra a versão do banco.
- **Sugestão:** ajustar a frase do LEIA-ME ou mostrar também na Saúde.

### 10. Exclusão de usuário com histórico vira desativação

- **Código:** `server/services/admin-users.js` (`deleteUser`): se a pessoa tem histórico, só desativa e encerra
  as sessões.
- **Ponto:** confirmar que o texto do botão **Excluir** avisa isso. Os guias já explicam.

### 11. `BKP-901` serve para duas situações

- **Código:** `server/services/backup/backup.js`: `alertOf` usa BKP-901 para "26 h sem backup que deu certo";
  o mesmo código vale para "backup interrompido" e "cópia não passou na conferência".
- **Sugestão:** dar código próprio ao alerta de 26 h e atualizar os dois espelhos (`shared/domain/error-codes.js`
  e `docs/suporte/codigos-de-erro.md`).

### 12. Textos de suporte ainda falam de "computador"

- **Código:** `shared/domain/error-codes.js`: BKP-101 ("Confira a internet do computador") e DISK-301 (ação
  "lixeira, downloads..."). O horário do backup, na aba Backup, diz "se o computador estiver desligado".
- **Decisão:** sistema na nuvem. Ver também `pendencias-de-decisao.md`, item 11.

### 13. CI sem gate de documentação

- **Código:** `.github/workflows/ci.yml` roda lint, testes e a trava dos testes. Não há etapa de documentação.
- **Regra:** a regra da software house diz que documentação sem atualização reprova no gate "Documentação".
  Não há `CHANGELOG.md` na raiz.

## Perguntas curtas para o Allan

1. ~~Trava de 15 min no computador: implementar ou tirar da spec?~~ Implementada em 23/12/2026 (item 1).
2. ~~Apagar dados nas Configurações da Rosa: só o administrador?~~ (resolvido em 23/12/2026: só o administrador; textos T-28 a aprovar)
3. Gerador do OpenAPI: aposentar ou atualizar? (item 3)
4. ~~Arquivos de Docker: apagar agora?~~ Removidos em 23/12/2026 (item 7).
