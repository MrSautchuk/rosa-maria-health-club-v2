# Divergências entre o código e as decisões

Lista do que o código **faz** e onde isso contradiz uma decisão, spec ou documento de operação.
Conferido no código deste branch (`docs/guias-nuvem`, HEAD `d054167`). Os guias descrevem o código;
os itens abaixo ficam como pendência para o Allan ou para o `software-engineer` decidir.

Cada item diz: **o que o código faz** (com arquivo), **o que a decisão diz** e **sugestão**.

## Alta prioridade

### 1. Backup: documentação de deploy diz que não está implementado

- **Código:** o backup em R2 está implementado (`server/services/backup/`, tabelas `backup_runs` e
  `backup_photos`, rotas `GET /api/backup` e `POST /api/backup/run`, script `scripts/restaurar-backup.mjs`).
- **Documento:** `deploy/oracle/LEIA-ME-DEPLOY.md`, última linha: "Backup diário para outra hospedagem:
  ver ADR-0014 (ainda não implementado aqui)". ADR-0014 também está com status **PROPOSTO**.
- **Sugestão:** atualizar a linha do LEIA-ME e mudar o status do ADR-0014 para "ACEITO (implementado no card #115)".

### 2. Sair da tela de erro não limpa a cópia local (decisão pendente do Allan)

- **Código:** `src/components/ErrorBoundary.jsx` (`sair()`) só faz `POST /api/auth/logout` e
  `window.location.assign('/')`. Não chama `applyWipe`, então a cópia (`rm_sync_meta_v1`) e o cache `api`
  continuam no celular.
- **Sair normal:** `src/lib/auth.jsx` (`finishLogout`) chama `wipePlan('logout')` (`src/lib/local-copy.js`):
  apaga a cópia e o cache `api`; a fila (`rm_outbox_v1`) fica.
- **Situação:** o Allan autorizou implementar o botão Sair da tela de erro. A escolha (limpar a cópia local ou
  não) ainda não foi registrada, e este branch não limpa. O guia da Rosa diz só que as marcações não são
  apagadas (verdade nos dois casos).

### 3. Aviso de celular sem sincronizar há 3 dias não é criado

- **Decisão:** ADR-0011 §3 e CA-17.4 (aviso na central quando o celular fica 72 h sem sincronizar).
- **Código:** `server/services/devices.js` calcula o campo `stale` na lista de celulares e **resolve** o
  aviso `device_stale` (ao renomear, revogar e sincronizar). Nenhum trecho do servidor **cria** esse
  aviso: as únicas criações de notificação são conflito (`conflicts.js`) e falta (`notifications.js`).
- **Efeito:** a Rosa não recebe o aviso de 3 dias na central. O campo `stale` aparece na lista de celulares
  do painel e nas configurações.
- **Sugestão:** criar o job que gera o aviso (ou tirar o item da decisão, se o Allan preferir só o painel).

### 4. Trava de 15 minutos no computador não existe no código

- **Decisão:** `docs/spec/regras-de-negocio.md`, RN-11 ("computador bloqueia após 15 min sem uso") e
  ADR-0015 §10 ("a regra de 15 minutos do computador ... segue como está").
- **Código:** não há nenhuma verificação de inatividade no computador (`grep` por inatividade/idle em
  `src/` e `shared/` não acha nada). Só o celular trava (`src/features/lock/AppLockGate.jsx`).
- **Pergunta ao Allan:** implementar a trava de 15 min no computador ou tirar a regra da spec?

## Média prioridade

### 5. Gerador do OpenAPI ainda tem o modelo de código de acesso

- **Código:** `scripts/gen-openapi.mjs` define `/auth/setup`, `/auth/unlock`, `/auth/access-code/rotate`
  e `/auth/recover` (linhas 56 a 77), com `access_code` e `recovery_code` nos schemas (linhas 259 e 260).
- **Decisão:** ADR-0012 e a nota do topo de `docs/arquitetura/openapi.yaml` dizem que essas rotas
  **saíram** do contrato. O próprio yaml diz "GERADO"; ADR-0014 e a regra do projeto dizem "editado à mão".
- **Risco:** rodar o gerador reintroduz o modelo abandonado.
- **Sugestão:** ou aposentar o `gen-openapi.mjs`, ou atualizá-lo e deixar uma só fonte. Decisão do Allan.

### 6. Resíduo do código de acesso no sincronismo

- **Código:** `server/services/sync-push.js` (linha 183) e `server/services/sync-snapshot.js` (linha 91)
  devolvem `access_code_version: 0`; `server/migrations.js` (linha 72) tem a coluna
  `access_code_version_seen`. O schema do yaml ainda exige o campo.
- **Decisão:** ADR-0012 (código de acesso abandonado).
- **Sugestão:** remover o campo nas respostas e, numa migração nova, a coluna. Baixo risco.

### 7. Sincronização: ADR-0002 diz uma coisa e o código faz outra

- **Autenticação do celular:** ADR-0002 §4 diz que `/api/sync/*` exige **login e papel `personal`**. O código
  usa **token de aparelho** (`requireDevice`, `server/app.js` linhas 101 e 102; `PUBLIC_ROUTES` em
  `shared/domain/permissions.js`). Isso segue o ADR-0011, mas o texto do ADR-0002 não foi atualizado.
- **Armazenamento:** ADR-0002 §1 diz IndexedDB (Dexie). O código guarda a fila no **localStorage**
  (`src/lib/sync-outbox.js`, com comentário de pendência) e só espelha no IndexedDB (`src/lib/bg-sync-store.js`,
  ADR-0016).
- **Sugestão:** atualizar o texto do ADR-0002 (nota de revisão) e fechar a pendência do card #77.

### 8. Configurações da Rosa: apagar dados fica acessível à Rosa

- **Código:** `src/features/settings/SettingsPage.jsx` (`DemoReset`) mostra à Rosa **Restaurar
  demonstração** e **Apagar tudo e começar do zero**. As rotas `POST /api/demo/reset` e `/api/demo/clear`
  são só do papel `personal` (`shared/domain/permissions.js`).
- **Decisão:** não encontrei decisão escrita que deixe esses botões com a Rosa. Eles apagam tudo e não
  têm desfazer.
- **Pergunta ao Allan:** deixar esses dois botões só para o administrador (ou escondê-los atrás de confirmação
  extra)?

### 9. Alertas do painel e destinos da central apontam para telas que não existem

- **Código:** `shared/domain/notifications.js` manda `backup_failed` para `/configuracoes/backup` e
  `disk_low` para `/configuracoes/sistema`. O `src/App.jsx` só tem `/configuracoes` (sem subrotas).
  `disk_low` e `backup_failed` não são criados em lugar nenhum (o próprio `openapi.yaml`, linha 4664, diz
  que ficam só na saúde do painel).
- **Sugestão:** tirar os destinos mortos ou criar as abas. Baixo risco enquanto nenhum aviso for criado.

### 10. Docker e Node 24 restaram no repositório

- **Código:** `Dockerfile` (raiz, `FROM node:24-alpine`), `deploy/Caddyfile` e `deploy/docker-compose.yml`.
- **Decisão:** ADR-0013 item 11 e `deploy/oracle/LEIA-ME-DEPLOY.md`: deploy **sem Docker**, Node **22**
  em `/opt/node22`. A pasta `deploy/` de Docker "fica de fora".
- **Sugestão:** apagar os arquivos de Docker (ou movê-los para uma pasta marcada como "não usada") e alinhar
  a versão do Node.

## Baixa prioridade

### 11. Exclusão de usuário com histórico vira desativação

- **Código:** `server/services/admin-users.js` (`deleteUser`, linhas 165 a 170): se a pessoa tem histórico,
  o servidor só **desativa** e encerra as sessões. Responde `deactivated: true`.
- **Ponto:** o botão da tela se chama **Excluir**. Confirmar que a mensagem da tela avisa que a conta vira
  desativada nesse caso. O guia do administrador já explica isso.

### 12. `BKP-901` serve para duas situações diferentes

- **Código:** `server/services/backup/backup.js` (`alertOf`) usa `BKP-901` para "faz mais de 26 horas sem backup
  que deu certo" e também `recoverInterruptedRuns` usa `BKP-901` para "backup interrompido". A lista oficial
  (`shared/domain/error-codes.js`) só descreve a segunda situação.
- **Efeito:** o painel mostra o mesmo código para duas coisas diferentes. O guia do administrador explica as duas.
- **Sugestão:** dar um código próprio à falta de backup (ex.: BKP-902) e atualizar os dois espelhos
  (`error-codes.js` e `docs/suporte/codigos-de-erro.md`).

### 13. Textos da interface e do suporte ainda falam de computador local

- **Código:** `shared/domain/error-codes.js`: DISK-301 (ação "lixeira, downloads, arquivos temporários"),
  BKP-101 ("Confira a internet do computador"). `src/features/settings/` e o painel: o horário do backup diz
  "Se o computador estiver desligado, roda ao ligar" (`AdminSettingsPage.jsx`, aba Backup).
- **Decisão:** sistema na nuvem, sem rede local (ADR-0003 descartado, ADR-0014 em nuvem).
- **Sugestão:** trocar "computador" por "servidor" nos textos de suporte e de backup (com a regra dos espelhos
  de códigos de erro: `error-codes.js` e `docs/suporte/codigos-de-erro.md` juntos).

### 14. CI sem gate de documentação

- **Código:** `.github/workflows/ci.yml` roda lint, testes e a trava dos testes. Não há etapa "Documentação".
- **Regra:** a regra da software house diz que documentação sem atualização reprova no gate "Documentação".
- **Sugestão:** criar o gate ou registrar a regra como pendente.

## Perguntas curtas para o Allan

1. Sair da tela de erro: limpa a cópia local ou não? (item 2)
2. Aviso de celular sem sincronizar há 3 dias: criar na central ou só no painel? (item 3)
3. Trava de 15 min no computador: implementar ou tirar da spec? (item 4)
4. Apagar dados nas Configurações da Rosa: só o administrador? (item 8)
5. Aposentar o gerador do OpenAPI ou atualizá-lo? (item 5)
