# Guia técnico e operação

Para o Allan, em nível de iniciante. Explica como o sistema é feito, por que foi feito assim, como
rodar no computador, como colocar no ar na Oracle e o que fazer quando algo dá errado.

Onde estão as decisões completas: `docs/arquitetura/adr/` (cada arquivo é uma decisão, com o porquê).
Onde está o contrato da API: `docs/arquitetura/openapi.yaml`. Onde está o passo a passo do deploy:
`deploy/oracle/LEIA-ME-DEPLOY.md`.

## Sumário

1. [Glossário rápido](#1-glossário-rápido)
2. [Arquitetura](#2-arquitetura)
3. [Sincronização offline](#3-sincronização-offline)
4. [Autenticação](#4-autenticação)
5. [Trava do celular (PWA)](#5-trava-do-celular-pwa)
6. [Backup no Cloudflare R2](#6-backup-no-cloudflare-r2)
7. [Rodar no computador](#7-rodar-no-computador)
8. [Como rodar os testes](#8-como-rodar-os-testes)
9. [Deploy na Oracle (sem Docker)](#9-deploy-na-oracle-sem-docker)
10. [Operação: tarefas do dia a dia](#10-operação-tarefas-do-dia-a-dia)
11. [Se o sistema cair](#11-se-o-sistema-cair)
12. [Regras do projeto](#12-regras-do-projeto)

---

## 1. Glossário rápido

| Termo | Explicação simples |
| --- | --- |
| **API** | As "portas" do servidor por onde o app pede e grava dados. Ex.: `GET /api/students` lista alunos. |
| **PWA** | "Aplicativo web": um site que pode ser instalado no celular e funcionar parcialmente sem internet. |
| **Service worker** | Um programa que o navegador roda em segundo plano para guardar arquivos e controlar o cache. |
| **SQLite** | Banco de dados em **um arquivo só** (`rosamaria.db`). Não precisa de servidor de banco separado. |
| **Migração (migration)** | Um passo que muda a estrutura do banco (criar tabela, nova coluna) de forma controlada e numerada. |
| **Express** | Biblioteca do Node.js que recebe as requisições e responde. |
| **Node.js** | O programa que roda o código JavaScript no servidor. A versão usada é a 22 (com suporte a `node:sqlite`). |
| **Cookie de sessão** | Um pedaço de dado que o navegador guarda para dizer "esta pessoa já entrou". Aqui se chama `rm_session`. |
| **Hash** | Transformar um texto em uma sequência fixa e irreversível. Senhas e tokens são guardados assim. |
| **WebAuthn** | Padrão do navegador para pedir digital ou código do aparelho. |
| **Caddy** | Programa que fica na frente do app, recebe o HTTPS (cadeado) e repassa para o Node. |
| **systemd** | O gerenciador de serviços do Linux. Ele inicia o app e o reinicia se ele cair. |
| **R2** | Armazenamento de arquivos da Cloudflare (parecido com um "Google Drive" para programas). Usamos para os backups. |
| **Criptografia de chave pública** | Um arquivo "tranca" (chave pública) e outro "destranca" (chave privada). O servidor só tem o que tranca. |
| **ADR** | "Registro de decisão de arquitetura": um texto curto que explica uma escolha e o motivo. |
| **Teste travado** | Teste que tem uma "impressão digital" (SHA-256) guardada. Se mudar sem autorização, o sistema reprova. |

## 2. Arquitetura

O sistema tem três partes: o **app** (o que a Rosa vê, no computador e no celular), o **servidor** (a
API e o banco) e o **backup** (uma cópia criptografada fora da Oracle).

```mermaid
flowchart LR
  subgraph Dispositivos
    PC["Computador<br/>(navegador, React)"]
    CEL["Celular<br/>(PWA + fila local)"]
  end
  subgraph Oracle["Máquina Oracle (Ubuntu)"]
    CADDY["Caddy<br/>HTTPS e proxy"]
    APP["Node.js + Express<br/>porta 3100 (só local)"]
    DB[("SQLite<br/>rosamaria.db")]
    FOTOS[/"data/uploads"/]
    CADDY --> APP
    APP --> DB
    APP --> FOTOS
  end
  R2[("Cloudflare R2<br/>backup criptografado")]
  PC -- "HTTPS" --> CADDY
  CEL -- "HTTPS" --> CADDY
  APP -- "backup diário<br/>(só o que tranca)" --> R2
```

**Pontos importantes:**

- O app é **um só código** (React) servido pelo mesmo servidor, para computador e celular. A tela muda
  pela largura e pelo aparelho (`shared/domain/`).
- O servidor só escuta na máquina (`HOST=127.0.0.1`). Quem fala com o mundo é o Caddy, pelo HTTPS.
- O banco é SQLite. Ele fica em `DATA_DIR` (no servidor: `/home/rosa/app/data`), fora da pasta do código.
- Pastas principais: `src/` (telas), `server/` (API, serviços, banco), `shared/` (regras usadas pelos dois
  lados, como validação e permissões), `deploy/oracle/` (arquivos de publicação), `docs/` (spec, ADRs,
  contrato da API, manuais).

Pastas e arquivos que você mais vai tocar:

| Onde | O que tem |
| --- | --- |
| `server/app.js` | Todas as rotas da API. |
| `server/migrations.js` | As mudanças de estrutura do banco, numeradas. |
| `shared/domain/permissions.js` | Quem pode usar cada rota (`ROUTE_ROLES`). Quem não está na lista fica **fechado**. |
| `shared/domain/error-codes.js` | A lista oficial dos códigos de erro (ex.: `SYNC-302`). |
| `src/lib/` | Fila de envio, sincronização, trava, cópia local. |
| `scripts/manage-users.js` | Criar e trocar senha de usuário pela linha de comando. |

## 3. Sincronização offline

**Problema:** a academia pode ficar sem internet. A Rosa precisa marcar presença e exercício mesmo
assim, e nada pode ser perdido nem gravado em dobro (ADR-0002, ADR-0016).

**Como funciona:**

1. Ao abrir o app, o celular baixa uma **cópia** dos atendimentos da janela de hoje (30 dias para trás e
   14 para frente) e a lista de alunos.
2. Cada marcação vira uma **operação** na **fila** (outbox) **antes** de aparecer o ✓. A fila fica
   guardada no celular (localStorage, com um espelho em IndexedDB para o service worker, ADR-0016).
3. A operação tem um `op_uid` (UUID gerado no celular). Se a mesma operação chegar duas vezes, o servidor
   devolve o resultado anterior: **nunca grava em dobro** (tabela `sync_ops`, na mesma transação).
4. O envio é sempre: **primeiro envia a fila** (`POST /api/sync/push`), **depois baixa a cópia**
   (`GET /api/sync/snapshot`). Assim a cópia nunca apaga algo que ainda não subiu.
5. Lotes de até 100 operações, cada lote em uma transação.
6. Quando tenta: ao abrir, ao voltar ao app, quando a conexão volta e a cada **30 segundos** com o app aberto.
7. Dois minutos seguidos sem falar com o servidor geram o aviso **NET-102**.

```mermaid
sequenceDiagram
  autonumber
  participant R as Rosa (celular)
  participant F as Fila local
  participant S as Servidor
  R->>F: marca presença (grava antes de mostrar ✓)
  Note over F: fila: 1 operação pendente
  F->>S: POST /api/sync/push (lote de até 100)
  S->>S: aplica cada op_uid uma vez (sync_ops)
  alt conflito (mesma presença mudada nos dois lados)
    S-->>F: resultado "conflict" (versão mais recente vale)
    Note over S: aviso "Marcação para conferir" na central
  end
  S-->>F: resultado final por op_uid
  F->>F: remove da fila só o que teve resultado final
  F->>S: GET /api/sync/snapshot
  S-->>R: cópia atualizada
```

**Regras que você precisa lembrar:**

- Pendência **não vence**: fica na fila até o servidor dar resultado final.
- Sessão vencida (401) **não apaga a fila**: o app pede login e depois envia.
- **Aviso de celular parado:** um job (`server/jobs/device-stale-check.js`) roda ao ligar o servidor e a cada hora. Quando um celular fica 72 h sem sincronizar, cria o aviso `device_stale` na central da Rosa; a sincronização completa resolve o aviso.
- Recusas `SYNC-202` a `SYNC-206` são resultados finais: a operação sai da fila e a Rosa vê o motivo.
- Tudo que o celular cria (marcações, avaliação) leva UUID próprio (`mark_uid`, `assessment_uid`).
- **Só quatro tipos de operação entram na fila** (`shared/domain/` e `src/lib/sync-queue.js`):
  `attendance.set` (presença), `exercise_mark.set` e `exercise_mark.undo` (marcar e desfazer exercício) e
  `assessment.create` (avaliação nova). Ajuste de séries, repetições, carga e descanso
  (`/appointments/:id/executions/items/adjust`), feedback da sessão e remarcação **não** passam pela fila:
  exigem internet.
- O servidor aceita todas as versões do formato de operação a partir da 1 (uma fila antiga não pode quebrar).
- **Divergência:** o ADR-0002 diz que a fila usa IndexedDB, mas o código guarda a fila no localStorage e
  só espelha no IndexedDB (ADR-0016). Ver `docs/guias/DIVERGENCIAS.md`.

## 4. Autenticação

Modelo decidido no ADR-0012: **usuário e senha, com papéis** (`personal`, `nutritionist`, `superuser`).
O modelo de código de acesso (ADR-0004 e ADR-0009) foi abandonado.

```mermaid
sequenceDiagram
  autonumber
  participant U as Navegador
  participant S as Servidor
  participant B as Banco
  U->>S: POST /api/auth/login (usuário, senha)
  S->>S: confere o hash da senha
  alt senha certa
    S->>B: cria sessão (token guardado como hash, vale 30 dias)
    S-->>U: cookie rm_session (HttpOnly)
  else senha errada
    S-->>U: 401 AUTH-302
    Note over S: 5 erros em 15 min bloqueiam o usuário
  end
  U->>S: qualquer rota /api (com o cookie)
  S->>S: requireAuth, requirePasswordChange, requireRole
  S-->>U: resposta, ou 403 AUTH-306 / 403 AUTH-307
```

- **Duração:** `SESSION_DURATION_DAYS = 30` em `shared/domain/session.js`. Conta a partir do login e
  **não renova** com o uso.
- **Senha provisória:** quem recebe senha nova (criada pelo admin ou pelo `manage-users.js`) só consegue
  usar `POST /api/auth/change-password` até trocar (AUTH-307).
- **Regras de senha** (`server/services/password-policy.js`): 10 a 128 caracteres, lista de senhas
  comuns, não pode ser igual ao usuário. Valem ao criar ou trocar, não ao entrar.
- **Redefinir senha** encerra todas as sessões daquele usuário.
- **Celular:** usa um **token de aparelho** (cabeçalho `Authorization`), não o cookie. A rota
  `/api/sync/*` aceita o token do aparelho (ADR-0011). Revogar um aparelho invalida o token.
- **Permissão por rota:** `shared/domain/permissions.js`. Rota que não está na tabela fica **fechada**
  (ninguém passa). Ao criar rota nova, ela precisa entrar na tabela.

## 5. Trava do celular (PWA)

Decisão do ADR-0015: o app pede **digital ou código do celular** para abrir, e trava sozinho depois de
**5 minutos** fora dele. Vale para iPhone e Android pelo navegador.

```mermaid
stateDiagram-v2
  [*] --> Trancado: abrir do zero
  Trancado --> Aberto: Desbloquear (digital ou código)
  Trancado --> Login: Usar a senha (nada é apagado)
  Login --> Aberto: entrar com senha
  Aberto --> Segundo_plano: app vai para o fundo
  Segundo_plano --> Trancado: voltou depois de mais de 5 min
  Segundo_plano --> Aberto: voltou em menos de 5 min
  Aberto --> Sem_trava: aparelho sem digital nem código
```

- A trava usa **WebAuthn local** (`userVerification: required`). O servidor **não confere** nada: é
  trava de conveniência e privacidade, não proteção contra malware.
- A regra de tempo é uma função pura (`shared/domain/app-lock.js`): usa o **maior** entre o tempo medido
  pelo relógio e pelo `performance.now()`.
- Enquanto trancado, nenhuma tela do sistema monta e a sincronização para.
- Não se ativa dentro da casca Android (`RosaMariaMobileApp`), que tem trava própria.
- **Resolvido em 23/12/2026:** a trava de 15 minutos sem uso no computador (RN-11, citada no ADR-0015) foi
  implementada. Ao travar, o computador encerra a sessão e leva ao login com a mensagem "Usuário bloqueado por ociosidade." (sem tela de senha). Ver `docs/guias/DIVERGENCIAS.md`, item 1.

## 6. Backup no Cloudflare R2

Decisão do ADR-0014 (implementado no card #115). Cópia **diária**, criptografada **antes** de sair do
servidor, em outra empresa (Cloudflare R2), para que a perda da Oracle não leve os backups junto.

```mermaid
flowchart TD
  A["Relógio interno<br/>(1 verificação por minuto)"] --> B{"Já passou o horário<br/>(03:00) e hoje não rodou?"}
  B -- não --> A
  B -- sim --> C["VACUUM INTO<br/>cópia consistente do banco"]
  C --> D["integrity_check<br/>conferência"]
  D --> E["Criptografia híbrida<br/>AES-256-GCM + chave pública RSA-OAEP"]
  E --> F["Envio para o R2<br/>(assinatura SigV4, só gravação)"]
  F --> G["Fotos de alunos<br/>(só as novas)"]
  G --> H["backup_runs: resultado e código"]
  H -- falhou --> I["Alerta no painel<br/>(BKP-101, BKP-202, BKP-901)"]
  H -- ok --> J["Retenção: 30 dias do banco"]
```

- **Arquivos:** `server/services/backup/` (`backup.js`, `crypto.js`, `r2-client.js`, `index.js`).
- **Formato:** cabeçalho `ROSABKP` + versão + chave do arquivo trancada + IV + tag + texto cifrado. O
  cabeçalho entra como dado autenticado (AAD).
- **Tabelas:** `backup_runs` (cada execução) e `backup_photos` (fotos já enviadas).
- **Testes:** usam um R2 falso em memória. Nenhum teste usa credencial real.
- **Sem R2 configurado:** o agendador continua rodando todo dia e registra uma execução com falha
  **BKP-101** ("hospedagem não configurada"). Sem a chave pública, a falha é **BKP-202**. O painel mostra o
  alerta. Isso é esperado até configurar.
- **Onde ficam no bucket:** o banco em `banco/rosamaria-AAAA-MM-DDTHH-MM-SSZ.db.enc` (retenção de 30 dias) e as
  fotos dos alunos em `fotos-alunos/`, com o caminho relativo a `uploads/alunos`.
- **Horário:** padrão 03:00, mas a spec diz 05:00. Decisão pendente do Allan (`docs/arquitetura/pendencias-de-decisao.md`, item 3).
- **Chave privada:** gerada no computador do Allan com
  `node scripts/restaurar-backup.mjs --gerar-par-de-chaves <arquivo-publico.pem>`. A privada é impressa
  **uma vez**. Não vai para o repositório nem para o servidor.
- **Divergência:** o ADR-0014 fala em "cron na máquina"; o código usa um agendador dentro do próprio
  processo do Node. Ver `docs/guias/DIVERGENCIAS.md`.

## 7. Rodar no computador

Pré-requisitos: Node.js 22 ou mais novo (o projeto usa `node:sqlite`) e npm.

```
npm ci
npm run dev
```

- `npm run dev` sobe a **API** em `http://localhost:3000` e o **Vite** (app com recarga) em
  `http://localhost:5173`. O Vite repassa `/api` para a porta 3000.
- Primeira execução com banco vazio: o servidor cria a conta inicial e **imprime a senha uma vez** no
  terminal. Se a saída não for um terminal, a senha não aparece: crie outra com
  `npm run users -- create <usuario> <senha> "<Nome>"`. Nunca escreva senha em arquivo.
- Banco vazio também carrega **dados de demonstração** (exceto se a chave `initialized` já existir em
  `settings`).
- Para o celular de teste, use o mesmo endereço da rede local apenas em teste. A produção é só pela Oracle.

Comandos úteis:

| Comando | Para que serve |
| --- | --- |
| `npm run dev` | Sobe API e app em modo de desenvolvimento. |
| `npm run build` | Gera a pasta `dist/` (o app pronto para produção). |
| `npm start` | Sobe só o servidor (`server/index.js`). |
| `npm run users -- list` | Lista usuários. |
| `npm run seed` | Carrega os dados de demonstração. |
| `npm run build:apk` | Gera o APK Android (precisa do ambiente Android configurado). |

## 8. Como rodar os testes

```
npm test          # roda tudo (Vitest, uma vez)
npm run test:watch  # roda de novo a cada mudança
npm run test:lock # confere a trava dos testes (SHA-256)
npm run lint      # ESLint
```

- Os testes ficam em `tests/` (cerca de 60 arquivos). Há testes de regra pura, de rota da API (com
  banco em memória), de sincronização, de backup (R2 falso) e de contrato.
- `npm run test:lock` lê `.github/test-lock.json`. Reprova se um teste travado **sumiu**, **mudou**,
  ganhou marcação de pular (`.skip`, `.only` etc.) ou se existe **teste novo sem trava**.
- O pre-push (`.githooks/pre-push`) roda as etapas de qualidade antes de cada `git push` (lint, testes e a trava). Ative com `npm run hooks:install`. Emergência: `SKIP_PREPUSH=1` (aparece aviso).

## 9. Deploy na Oracle (sem Docker)

Fonte operacional: **`deploy/oracle/LEIA-ME-DEPLOY.md`** (é o roteiro que vale; este capítulo resume).
Endereço público: **https://rosamaria.204.216.176.48.sslip.io** (o Caddy cuida do certificado).

**Modelo:**

- O **build** é feito no Windows do Allan (`publicar.ps1`). O servidor só recebe um pacote `.tar.gz`
  e instala. Nada de compilar na máquina fraca.
- O app roda com o usuário próprio **`rosa`** (sem login, sem sudo), em `/home/rosa/app`.
- O usuário `ubuntu` (o do SSH, alias `oracle`) administra. Ele não é usado pelo app.
- O app não mexe no MercadoFácil nem no site antigo da Rosa. A porta interna é a **3100**, só para o Caddy.
- A pasta do app tem: `releases/` (versões), `current` (link para a versão ativa), `data/` (banco, fotos e
  cópias pré-deploy), `.env` (valores reais, dono `rosa`, modo 600).

```mermaid
flowchart LR
  W["Windows do Allan<br/>publicar.ps1<br/>build + pacote"] -- "scp (alias oracle)" --> T["/tmp/rosa-pacote"]
  T --> AT["atualizar.sh<br/>(como ubuntu, sudo -u rosa)"]
  AT --> R["releases/AAAAMMDD-HHMMSS"]
  AT --> BK["data/backups-pre-deploy<br/>cópia do banco"]
  AT --> EN["ensaio numa cópia do banco<br/>(porta 3199)"]
  EN -- ok --> CUR["troca o link current"]
  CUR --> SV["systemd reinicia rosa"]
  SV --> HC{"/api/health responde?"}
  HC -- sim --> OK["no ar"]
  HC -- não --> VOLTA["volta para a release anterior"]
```

**Senhas:** nunca escreva senha em arquivo nem no histórico do shell. Os comandos pedem a senha com
`read -rs` (não aparece na tela) e apagam a variável logo depois (`unset`). Comece sempre com `cd /tmp`:
a pasta pessoal do `ubuntu` não é legível pelo `rosa`.

### 9.1 Primeira instalação (do zero)

Faça uma vez. Comandos para o terminal da Oracle (SSH como `ubuntu`), salvo quando indicado.

**A. Preparar a máquina**

1. Pastas e `.env`:

   ```sh
   sudo install -d -o rosa -g rosa -m 750 /home/rosa/app /home/rosa/app/releases /home/rosa/app/data
   cd /tmp && sudo -u rosa -H nano /home/rosa/app/.env      # colar o conteúdo de deploy/oracle/env.exemplo
   sudo chmod 600 /home/rosa/app/.env
   ```

   Preencha os valores reais (chaves do R2, caminho da chave pública). **Não** cole senhas no repositório.
2. Porta 3100 livre: `ss -ltn | grep ':3100'` não deve mostrar nada.
3. Caddy: `systemctl status caddy`. Se não existir, instalar o Caddy oficial.
4. Portas 80 e 443 liberadas na regra da Oracle (painel, feito pelo Allan) **e** no iptables da máquina:
   `sudo iptables -L INPUT -n --line-numbers`.
5. `ubuntu` com sudo sem senha: `sudo -n true && echo ok` (o `atualizar.sh` depende disso).

**B. Enviar a versão (no Windows, na raiz do projeto)**

```bat
powershell -NoProfile -ExecutionPolicy Bypass -File deploy\oracle\publicar.ps1 -PrimeiraVez
```

Instala a release em `releases/` e **não inicia o serviço**.

**C. Configurar no servidor**

1. Serviço, log e Caddy (sem apagar nada):

   ```sh
   sudo cp /tmp/rosa-pacote/rosa.service /etc/systemd/system/rosa.service
   sudo systemctl daemon-reload
   sudo mkdir -p /etc/systemd/journald.conf.d
   sudo cp /tmp/rosa-pacote/journald-rosa.conf /etc/systemd/journald.conf.d/rosa.conf
   sudo systemctl restart systemd-journald
   sudo sh -c 'cat /tmp/rosa-pacote/Caddyfile.oracle >> /etc/caddy/Caddyfile'
   sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy
   ```

   Se a validação falhar, **não recarregue**: corrija o trecho colado no fim do Caddyfile.
   Se `/tmp/rosa-pacote` tiver sido limpo (reinício), rode o `publicar.ps1` de novo.

2. **Criar a conta da Rosa (papel `personal`)** antes de subir o serviço. A senha é digitada na hora
   e é provisória (a Rosa troca no primeiro acesso):

   ```sh
   read -rs -p "Senha provisória da Rosa (não aparece na tela): " SENHA; echo
   cd /tmp && sudo -u rosa -H env DATA_DIR=/home/rosa/app/data \
     /opt/node22/bin/node /home/rosa/app/current/scripts/manage-users.js \
     create rosa "$SENHA" "Rosa Maria" "Personal Trainer"
   unset SENHA
   ```

3. **Criar o superuser (Allan)**, o usuário do painel de administração. A senha é digitada por ele:

   ```sh
   read -rs -p "Senha provisória do superuser (não aparece na tela): " SENHA; echo
   cd /tmp && sudo -u rosa -H env DATA_DIR=/home/rosa/app/data \
     /opt/node22/bin/node /home/rosa/app/current/scripts/manage-users.js \
     create <usuario-do-allan> "$SENHA" "Nome do Allan" "Superusuário" --role-code superuser
   unset SENHA
   ```

   Conferir com `... manage-users.js list`. Não use `--keep`: a troca no primeiro acesso é o padrão.

4. **Marcar o banco como inicializado** (senão o primeiro start carrega dados de demonstração):

   ```sh
   cd /tmp && sudo -u rosa -H env DATA_DIR=/home/rosa/app/data /opt/node22/bin/node --input-type=module - <<'EOF'
   import { DatabaseSync } from 'node:sqlite';
   const db = new DatabaseSync(process.env.DATA_DIR + '/rosamaria.db');
   db.exec("INSERT OR IGNORE INTO settings (key, value) VALUES ('initialized', '1')");
   db.close();
   EOF
   ```

5. Subir o serviço e conferir:

   ```sh
   sudo systemctl enable --now rosa
   systemctl status rosa --no-pager
   curl -fsS http://127.0.0.1:3100/api/health
   ```

   Depois, abrir o endereço público no navegador.

6. **Configurar o backup** (seção 6). Sem isso, o backup diário não sai do servidor.

### 9.2 Atualizar para uma versão nova

No Windows, na raiz do projeto:

```bat
powershell -NoProfile -ExecutionPolicy Bypass -File deploy\oracle\publicar.ps1
```

O script faz o build, empacota, envia para `/tmp/rosa-pacote` e roda o `atualizar.sh`, que:

1. Cria a release e roda `npm ci --omit=dev`.
2. Copia o banco para `data/backups-pre-deploy/` (sem parar o app).
3. **Ensaia** a versão nova numa cópia do banco (as migrações rodam ali). Se falhar, nada muda.
4. Troca o link `current`, reinicia o serviço e confere `/api/health`.
5. Se a versão nova não responder, **volta sozinha** para a anterior (só o código, não o banco).
6. Guarda as 3 últimas releases e os 10 últimos backups pré-deploy.

**Atenção com o banco:** as migrações podem recriar tabelas. Uma versão antiga pode não entender o banco já
migrado. Depois de um deploy, voltar a versão antiga só funciona com o banco anterior (9.4), e isso
**perde** o que foi gravado depois do deploy.

Se o `.env` mudar, reinicie: `sudo systemctl restart rosa` (o app só lê o `.env` ao iniciar).

### 9.3 Voltar para a versão anterior

```bat
powershell -NoProfile -ExecutionPolicy Bypass -File deploy\oracle\publicar.ps1 -Voltar
```

- **Só o código está ruim e o banco está bem:** use o `-Voltar`. As gravações feitas depois do deploy
  (alunos, presenças, avaliações, marcações do celular) continuam valendo.
- **O banco ficou ruim ou a versão antiga não sobe com ele:** restaure o backup pré-deploy (9.4). Isso
  **apaga** o que foi gravado depois do deploy. Antes, o Allan confirma com a Rosa o que se perde.

### 9.4 Restaurar o banco

Escolha a cópia imediatamente anterior ao deploy que deu problema (`ls -lt` na pasta; o nome é
`rosamaria-AAAAMMDD-HHMMSS.db`). Depois, o Allan confirma o que se perde.

```sh
sudo systemctl stop rosa
cd /tmp
# guarda o banco atual (com o que está no WAL) antes de substituir
sudo -u rosa sh -c 'mkdir -p /home/rosa/app/data/antes-da-restauracao-$(date +%Y%m%d-%H%M%S) && cp /home/rosa/app/data/rosamaria.db* /home/rosa/app/data/antes-da-restauracao-*/'
sudo -u rosa cp /home/rosa/app/data/backups-pre-deploy/rosamaria-AAAAMMDD-HHMMSS.db /home/rosa/app/data/rosamaria.db
sudo -u rosa rm -f /home/rosa/app/data/rosamaria.db-wal /home/rosa/app/data/rosamaria.db-shm
sudo systemctl start rosa
curl -fsS http://127.0.0.1:3100/api/health
```

- A pasta `antes-da-restauracao-*` guarda o banco de antes da volta. **Não apague** sem o Allan confirmar.
- Nunca copie o banco com o serviço rodando (pode sair pela metade). Pare o serviço primeiro.
- As cópias `backups-pre-deploy` ficam **sem criptografia**, no mesmo disco, com dados de saúde. Isso é
  decisão pendente do Allan (`docs/arquitetura/pendencias-de-decisao.md`, item 6).
- Para restaurar do R2, ver a seção 6.5 do `LEIA-ME-DEPLOY.md` (baixar o `.enc`, restaurar no computador com a
  chave privada copiada em arquivo temporário e apagá-lo logo depois, enviar o `.db` ao servidor e copiá-lo como acima).
- Teste o procedimento numa máquina limpa antes da homologação e uma vez por mês (ADR-0014).

### 9.5 Rotacionar as chaves

**Chave pública/privada do backup:**

1. No computador: `node scripts/restaurar-backup.mjs --gerar-par-de-chaves C:\caminho\nova-publica.pem`.
   Guarde a **privada nova** no gerenciador de senhas e numa cópia impressa.
2. Envie a pública nova para `/home/rosa/app/backup-publica.pem` (ou outro nome) com dono `rosa`, modo 600.
   Ver a seção 6.2 do `LEIA-ME-DEPLOY.md`.
3. Aponte `BACKUP_CHAVE_PUBLICA_ARQUIVO` para ele no `.env` (`sudo -u rosa -H nano /home/rosa/app/.env`).
4. `sudo systemctl restart rosa` e rode **Fazer backup agora** no painel.
5. **Guarde a chave privada antiga** até os backups feitos com ela saírem da retenção (30 dias). Sem ela,
   esses backups não abrem.

**Chave de API do R2:**

1. No painel da Cloudflare, crie uma chave nova **só de gravação** para o bucket.
2. Atualize `BACKUP_R2_ACCESS_KEY_ID` e `BACKUP_R2_SECRET_ACCESS_KEY` no `.env`.
3. `sudo systemctl restart rosa` e **Fazer backup agora**. Confira o resultado.
4. Só então revogue a chave antiga na Cloudflare.

**Senha de usuário:** `read -rs -p "Nova senha provisória: " SENHA; echo` e depois
`cd /tmp && sudo -u rosa -H env DATA_DIR=/home/rosa/app/data /opt/node22/bin/node /home/rosa/app/current/scripts/manage-users.js passwd <usuario> "$SENHA"`, seguido de `unset SENHA`.
`passwd` encerra as sessões da conta.

### 9.6 Conferir o que está rodando

```sh
systemctl status rosa --no-pager
journalctl -u rosa -n 80 --no-pager
journalctl --disk-usage          # deve ficar abaixo de 50M
free -m                          # RAM e swap
df -h /home/rosa                 # espaço do disco
```

No painel: **Administração > Saúde do sistema** e **Configurações > Backup / Sistema**.

## 10. Operação: tarefas do dia a dia

| Tarefa | Como |
| --- | --- |
| Ver se o app responde | `curl -fsS http://127.0.0.1:3100/api/health` (no servidor). |
| Ver o último erro | `journalctl -u rosa -n 80 --no-pager`. |
| Liberar espaço | Conferir `df -h`. Releases antigas e backups pré-deploy são podados sozinhos; o que sobrar é lixo de cópia. Não apague `data/` sem backup. |
| Conferir backup | Painel > Saúde do sistema > Backup. Ou `GET /api/backup` (só administrador). |
| Criar usuário | Pelo painel (Administração > Usuários). Só se o painel não servir: o comando de 9.1 C2 na Oracle. `npm run users` no seu computador mexe no banco **local**, não no da Oracle. |
| Desconectar um celular | Painel > Configurações > Celulares e sessões. |
| Ver a versão do banco | Painel > Configurações > Sistema ("Versão do banco"). É o `PRAGMA user_version` do SQLite, definido em `server/migrations.js` (`SCHEMA_VERSION`, hoje 1). Subir uma migração nova aumenta esse número. |

## 11. Se o sistema cair

Siga a ordem. Não pule etapas e **não apague nada** antes de olhar o log. Detalhes completos na seção 7 do
`deploy/oracle/LEIA-ME-DEPLOY.md`.

| Sintoma | O que olhar | O que fazer |
| --- | --- | --- |
| Site não abre, o app está parado | `systemctl status rosa --no-pager` e `journalctl -u rosa -n 80 --no-pager` | `sudo systemctl restart rosa`; conferir `curl -fsS http://127.0.0.1:3100/api/health` |
| Reinicia em loop e desiste | erro no journal (`.env` faltando, porta 3100 ocupada: `ss -ltn \| grep 3100`) | corrigir a causa; depois `sudo systemctl reset-failed rosa` e `sudo systemctl start rosa` |
| Memória: o app some de vez em quando | `free -m`; `journalctl -u rosa` com "Killed" ou "out of memory" | o serviço tem teto de 400 MB e reinicia sozinho. Se for frequente, avisar o Allan antes de mudar o limite |
| HTTPS não abre, o app responde por dentro | `systemctl status caddy --no-pager` | `sudo caddy validate --config /etc/caddy/Caddyfile`; se passar, `sudo systemctl reload caddy`. Se não passar, não recarregue |
| Porta 80 ou 443 bloqueada | `sudo iptables -L INPUT -n --line-numbers` | liberar na regra da Oracle e no iptables (o painel é com o Allan) |
| Disco cheio | `df -h /`; `du -sh /home/rosa/app/*`; `journalctl --disk-usage` | `sudo journalctl --vacuum-size=50M`; não apagar a cópia pré-deploy mais recente; avisar o Allan |
| Banco com erro ou dados faltando | `journalctl -u rosa` e o painel (Saúde) | restaurar com 9.4 (pré-deploy) ou 6.5 (R2), com a confirmação do Allan. `-Voltar` não resolve o banco |
| Backup falhando | painel (Backup): `BKP-101`, `BKP-202` ou `BKP-901` | `docs/suporte/codigos-de-erro.md`. `BKP-901` também aparece depois de queda no meio do backup |
| Mudou o `.env` e nada muda | o serviço não releu | `sudo systemctl restart rosa` |

**Ordem para uma queda geral:**

1. O endereço público não abre, mas `curl` local responde? É o Caddy ou as portas (linhas 3 e 4 da tabela).
2. `curl` local não responde? Veja o journal e a memória (linhas 1 a 3).
3. Foi uma versão nova que quebrou? `publicar.ps1 -Voltar` (9.3). Se os dados estiverem ruins, 9.4.
4. O banco parece corrompido? **Não mexa no banco.** Pare o serviço, copie o arquivo atual para outro nome
   (com `sudo -u rosa cp`) e só então restaure a cópia boa (9.4).
5. Não resolveu? Anote o horário, o que apareceu na tela e o último erro do `journalctl`, e avise o Allan.

## 12. Regras do projeto

- **Documentação anda com o código.** Mudou funcionalidade, atualize o manual e os guias no mesmo PR.
  Pela regra da software house, o CI deveria reprovar um PR sem isso (etiqueta `sem-mudanca-de-doc` só para
  mudança interna). **Hoje o `.github/workflows/ci.yml` não tem esse gate** (roda lint, testes e a trava dos
  testes). Não há `CHANGELOG.md` na raiz ainda. Ver `DIVERGENCIAS.md`.
- **Testes travados.** `.github/test-lock.json` guarda a impressão digital dos testes travados. Teste
  novo pode ser criado e travado. **Apagar ou alterar um teste travado exige autorização do Allan.**
- **Contrato da API à mão.** `docs/arquitetura/openapi.yaml` é editado à mão, no mesmo PR da mudança de
  rota (cite o RF). **Atenção:** `scripts/gen-openapi.mjs` ainda tem rotas do modelo antigo de código de
  acesso. Não rode esse script sem revisar antes (ver `DIVERGENCIAS.md`).
- **Códigos de erro espelhados.** A lista oficial é `shared/domain/error-codes.js`. A tabela para
  suporte é `docs/suporte/codigos-de-erro.md`. Mudou em um, mude no outro.
- **Permissões fechadas por padrão.** Rota nova sem linha em `shared/domain/permissions.js` responde 403.
- **Sem segredos no repositório.** Chaves, senhas, tokens e `.env` ficam fora do Git. O pacote de deploy
  recusa `.db`, `.env`, chaves e APK.
- **Decisões novas viram ADR.** Mudança de stack, custo ou requisito passa pelo Allan antes.
