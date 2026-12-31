# Deploy na Oracle (sem Docker)

Endereço fixo: **https://rosamaria.204.216.176.48.sslip.io** (HTTPS automático pelo Caddy).
Pasta do app no servidor: `/home/rosa/app` (releases, data, o link `current` e o `.env`).
O app roda com o usuário próprio **`rosa`** (sistema, sem login, pasta em modo 750), isolado do
usuário `ubuntu` (que é o do SSH e do MercadoFácil). O usuário `rosa` e o Node 22 em `/opt/node22`
**já estão criados**: não precisa criar de novo.
O app antigo da Rosa (`/home/ubuntu/rosa-maria-health-club`) e o MercadoFácil **não são mexidos**.
Porta interna do app: **3100** (só o Caddy acessa, em `127.0.0.1`).

Arquivos desta pasta:

| Arquivo | Onde roda | Para que |
| --- | --- | --- |
| `publicar.ps1` | Windows do Allan | build, pacote, envio para uma pasta nova `~/rosa-pacote-<data-hora>` (700) e chamada do `atualizar.sh` |
| `atualizar.sh` | servidor (como `ubuntu`) | cria a release como `rosa`, ensaia, troca `current`, confere e reverte se falhar |
| `rosa.service` | servidor (`/etc/systemd/system`) | serviço do app (roda como `rosa`) |
| `Caddyfile.oracle` | servidor (`/etc/caddy/Caddyfile`) | HTTPS e proxy |
| `journald-rosa.conf` | servidor (`/etc/systemd/journald.conf.d/rosa.conf`) | limita o log a 50 MB |
| `env.exemplo` | modelo do `.env` | copiar para `/home/rosa/app/.env` |
| `backup-banco.mjs` | enviado dentro do pacote | cópia do banco (usado pelo `atualizar.sh`) |

Quem conecta é sempre o `ubuntu` (alias `oracle`). Como `rosa` não tem login, o `publicar.ps1` envia
os arquivos para uma pasta nova na pasta pessoal do `ubuntu`, `~/rosa-pacote-<data-hora>` (permissão 700;
o `rosa` não lê essa pasta, e o pacote é aberto pelo `ubuntu`). O `atualizar.sh`, rodando como `ubuntu`
com `sudo`, faz as tarefas da pasta do app com `sudo -u rosa`.

**Senhas:** nunca escreva senha em arquivo, em chat ou no histórico do shell. O `manage-users.js` pede a
senha no terminal (ela não aparece na tela); nunca use a senha na linha de comando.

## 1. Primeira instalação

**A. Preparar a máquina (uma vez)**

1. Pastas e `.env`:
   ```sh
   sudo install -d -o rosa -g rosa -m 750 /home/rosa/app /home/rosa/app/releases /home/rosa/app/data
   cd /tmp && sudo -u rosa -H nano /home/rosa/app/.env      # colar o conteúdo de env.exemplo
   sudo chmod 600 /home/rosa/app/.env                        # dono continua rosa
   ```
2. Confirmar que a porta 3100 está livre: `ss -ltn | grep ':3100'` não deve mostrar nada.
3. Confirmar o Caddy: `systemctl status caddy`. Se não existir, instalar o Caddy oficial (apt).
   Se ele roda em Docker, o bloco vai para o Caddyfile desse contêiner.
4. Portas 80 e 443: abrir na regra de segurança da Oracle (painel, feito pelo Allan).
   **Atenção:** imagens Ubuntu da Oracle costumam ter regras de iptables próprias que bloqueiam
   essas portas mesmo com o painel liberado. Conferir com `sudo iptables -L INPUT -n --line-numbers`.
5. Conferir que o `ubuntu` tem sudo sem senha: `sudo -n true && echo ok` (o `atualizar.sh` depende disso).

**B. Enviar a versão (no Windows, na raiz do projeto)**

```bat
powershell -NoProfile -ExecutionPolicy Bypass -File deploy\oracle\publicar.ps1 -PrimeiraVez
```

Isso envia tudo para `~/rosa-pacote-<data-hora>` (o caminho aparece no fim da publicação), instala a release em `/home/rosa/app/releases` (como `rosa`,
com as dependências de produção) e **não inicia o serviço**.

**C. Configurar no servidor**

1. Serviço, log e Caddy (copiar sem apagar nada):
   ```sh
   # P = a pasta do pacote que o publicar.ps1 mostrou no fim (ex.: ~/rosa-pacote-AAAAMMDD-HHMMSS)
   sudo cp P/rosa.service /etc/systemd/system/rosa.service
   sudo systemctl daemon-reload
   sudo mkdir -p /etc/systemd/journald.conf.d
   sudo cp P/journald-rosa.conf /etc/systemd/journald.conf.d/rosa.conf
   sudo systemctl restart systemd-journald
   sudo sh -c 'cat P/Caddyfile.oracle >> /etc/caddy/Caddyfile'
   sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy
   ```
   Se a validação falhar, não recarregue: corrija o trecho colado no fim do Caddyfile.
   Se a pasta `P` tiver sido apagada, rode o `publicar.ps1` de novo antes (ele cria uma pasta nova).
2. **Criar a conta da Rosa (papel personal) antes de subir o serviço.** Sem usuário, o app cria uma conta
   `rosa` na primeira execução; por isso crie a sua antes. O comando roda como `rosa`, com o banco em
   `/home/rosa/app/data`. A senha é provisória: a Rosa troca no primeiro acesso.
   ```sh
   cd /tmp && sudo -u rosa -H env DATA_DIR=/home/rosa/app/data \
     /opt/node22/bin/node /home/rosa/app/current/scripts/manage-users.js \
     create rosa "Rosa Maria" --cargo "Personal Trainer"
   ```
   (sem `--role-code`, o papel é `personal`.)
3. **Criar o superuser (Allan).** É a conta que usa o painel de administração, faz backup e vê a trilha.
   Escolha o nome de usuário com o Allan; a senha é digitada por ele, na hora, e não é anotada aqui:
   ```sh
   cd /tmp && sudo -u rosa -H env DATA_DIR=/home/rosa/app/data \
     /opt/node22/bin/node /home/rosa/app/current/scripts/manage-users.js \
     create <usuario-do-allan> "Nome do Allan" --cargo "Superusuário" --role-code superuser
   ```
   Confira: `sudo -u rosa -H env DATA_DIR=/home/rosa/app/data /opt/node22/bin/node /home/rosa/app/current/scripts/manage-users.js list`.
   Na primeira entrada o sistema pede a troca da senha (padrão; não use `--keep`).
4. **Marcar o banco como inicializado.** Sem isso, o primeiro start carrega dados de demonstração.
   ```sh
   cd /tmp && sudo -u rosa -H env DATA_DIR=/home/rosa/app/data /opt/node22/bin/node --input-type=module - <<'EOF'
   import { DatabaseSync } from 'node:sqlite';
   const db = new DatabaseSync(process.env.DATA_DIR + '/rosamaria.db');
   db.exec("INSERT OR IGNORE INTO settings (key, value) VALUES ('initialized', '1')");
   db.close();
   EOF
   ```
5. Subir o serviço:
   ```sh
   sudo systemctl enable --now rosa
   systemctl status rosa --no-pager
   curl -fsS http://127.0.0.1:3100/api/health
   ```
   Depois, abrir https://rosamaria.204.216.176.48.sslip.io no navegador.
6. Configurar o backup (seção 6). Sem isso o backup diário não sai do servidor.

## 2. Publicar uma nova versão

No Windows, na raiz do projeto:

```bat
powershell -NoProfile -ExecutionPolicy Bypass -File deploy\oracle\publicar.ps1
```

O script faz o build, empacota, envia para uma pasta nova `~/rosa-pacote-<data-hora>` (700) e roda o `atualizar.sh`, que:

1. cria a release (como `rosa`) e roda `npm ci --omit=dev`;
2. copia o banco para `/home/rosa/app/data/backups-pre-deploy/` (sem parar o app);
3. ensaia a versão nova numa cópia do banco (as migrações rodam ali). Se falhar, nada muda;
4. troca o link `current`, reinicia o serviço e confere `/api/health`;
5. se a versão nova não responder, volta sozinha para a anterior (a volta automática só troca a versão, **não** o banco).

Guarda as 3 últimas releases. Backups pré-deploy: no máximo 3, e apaga os com mais de 7 dias (o mais recente
nunca é apagado). A pasta `backups-pre-deploy` é 700 e os arquivos são 600.

**Atenção sobre o banco no deploy:** as migrações podem recriar tabelas (por exemplo, `sync_conflicts` e as
tabelas com ids que não se reaproveitam). Por isso uma versão antiga pode não entender o banco já migrado.
Depois de um deploy, a volta para a versão antiga só funciona com o banco anterior (seção 3), e isso
perde o que foi gravado depois do deploy.

Se o `.service` ou o Caddyfile mudarem, copie de novo com os comandos da etapa 1C.
Se o `.env` mudar, reinicie o serviço: `sudo systemctl restart rosa`. O app só lê o `.env` ao iniciar.

## 3. Voltar para a versão anterior

```bat
powershell -NoProfile -ExecutionPolicy Bypass -File deploy\oracle\publicar.ps1 -Voltar
```

Isso só troca a versão de código. **O banco não volta sozinho.** Escolha com cuidado:

- **Só o código está ruim e o banco está bem:** use o `-Voltar`. As gravações feitas depois do deploy
  (alunos, presenças, avaliações, marcações do celular) continuam valendo.
- **O banco ficou ruim ou a versão antiga não sobe com ele:** restaure o backup pré-deploy (abaixo).
  **Restaurar o backup pré-deploy apaga tudo o que foi gravado depois do deploy.** Antes de fazer isso,
  o Allan confirma com a Rosa o que se perde (o que foi lançado desde o horário do deploy).

Como escolher o backup: o nome é `rosamaria-AAAAMMDD-HHMMSS.db`, e a data e a hora são as do deploy que
criou a cópia. Escolha a cópia imediatamente anterior ao deploy que deu problema:
`sudo -u rosa ls -lt /home/rosa/app/data/backups-pre-deploy/` (a pasta é do `rosa`, então o `ls` roda como ele).

```sh
sudo systemctl stop rosa
# guarda o banco atual (com o que está no WAL) antes de substituir
sudo -u rosa sh -c 'mkdir -p /home/rosa/app/data/antes-da-restauracao-$(date +%Y%m%d-%H%M%S) && cp /home/rosa/app/data/rosamaria.db* /home/rosa/app/data/antes-da-restauracao-*/'
sudo -u rosa cp /home/rosa/app/data/backups-pre-deploy/rosamaria-AAAAMMDD-HHMMSS.db /home/rosa/app/data/rosamaria.db
sudo -u rosa rm -f /home/rosa/app/data/rosamaria.db-wal /home/rosa/app/data/rosamaria.db-shm
sudo systemctl start rosa
curl -fsS http://127.0.0.1:3100/api/health
```

Se a pasta `antes-da-restauracao-*` ficar, ela guarda o banco de antes da volta: não apague sem o Allan
confirmar. (Ela não é apagada pela retenção do `atualizar.sh`.)

## 4. Usuários

Mesmo comando da etapa 1C (`create`), trocando os dados. Todos os comandos abaixo rodam como `rosa`,
com `DATA_DIR` apontando para o banco de produção:

```sh
M="sudo -u rosa -H env DATA_DIR=/home/rosa/app/data /opt/node22/bin/node /home/rosa/app/current/scripts/manage-users.js"
$M list
$M activate <usuario>
$M deactivate <usuario>
```

Trocar a senha de alguém (a pessoa troca de novo no próximo acesso, a menos que se use `--keep`):

```sh
$M passwd <usuario>
```

O `passwd` encerra as sessões anteriores da conta. Para papel diferente de `personal`, use
`create ... --role-code nutritionist` ou `superuser`.

## 5. Conferir o que está rodando

```sh
systemctl status rosa --no-pager
journalctl -u rosa -n 80 --no-pager
journalctl --disk-usage                 # deve ficar abaixo de 50M
free -m                                 # RAM e swap
```

No painel do superuser: **Saúde** (disco, versão do banco, erros recentes) e, em **Administração > Configurações**, as abas **Backup** (último backup, resultado e alerta de 26 horas sem backup bom) e **Sistema** (versão e aparelhos). Olhar depois de cada deploy e uma vez por semana.

## 6. Backup e restauração

O backup diário sai do servidor criptografado e vai para o **Cloudflare R2** (ADR-0014). O código já
está pronto; ele só funciona quando as variáveis do R2 e a chave pública estiverem no `.env`.

**6.1 Bucket e chave do R2 (feito pelo Allan no painel da Cloudflare):**
- Criar um bucket (privado, sem acesso público). Nome sugerido: `rosa-backup`.
- Criar uma chave de API **só de gravação** para o bucket. Essa chave vai no servidor; ela não serve para ler os backups.
- Colocar no `/home/rosa/app/.env` (sem aspas, sem espaços):
  `BACKUP_R2_ENDPOINT` (o endereço `https://<conta>.r2.cloudflarestorage.com`), `BACKUP_R2_BUCKET`,
  `BACKUP_R2_ACCESS_KEY_ID`, `BACKUP_R2_SECRET_ACCESS_KEY` e `BACKUP_CHAVE_PUBLICA_ARQUIVO`.
- Reiniciar: `sudo systemctl restart rosa`.
- Enquanto alguma variável do R2 estiver vazia, o backup diário roda e falha com `BKP-101`; sem a chave
  pública, falha com `BKP-202`. Os dois aparecem no painel do superuser.

**6.2 Par de chaves (uma vez, no computador do Allan):**

```bat
node scripts\restaurar-backup.mjs --gerar-par-de-chaves C:\caminho\backup-publica.pem
```

- O arquivo `backup-publica.pem` é a chave **pública**: ela vai para o servidor.
- A chave **privada** é impressa no terminal **uma única vez**. Copie para o gerenciador de senhas e para
  uma cópia impressa guardada em lugar seguro. Ela **nunca** vai para o servidor e nunca vai para o
  repositório. Sem a privada, nenhum backup se abre.

Enviar a pública para o servidor (sugestão de caminho, que o `.env` aponta):

```sh
scp C:\caminho\backup-publica.pem oracle:/tmp/backup-publica.pem     # no Windows
sudo install -o rosa -g rosa -m 600 /tmp/backup-publica.pem /home/rosa/app/backup-publica.pem
rm /tmp/backup-publica.pem
```

Com `BACKUP_CHAVE_PUBLICA_ARQUIVO=/home/rosa/app/backup-publica.pem` no `.env`.

**6.3 Conferir que o backup rodou:** painel do superuser (Backup), ou `GET /api/backup` (só superuser).
O painel mostra o último backup bom, o tamanho, o próximo horário e a retenção. O horário padrão é 03:00
(há uma decisão pendente sobre 05:00, ver `docs/arquitetura/pendencias-de-decisao.md`). O job roda mesmo sem R2 configurado e registra a falha.

**6.4 O que tem no backup:** o banco inteiro (todos os dados da Rosa, usuários e sessões) e as fotos dos
alunos (pasta `uploads/alunos`, uma vez cada). Não entram as fotos de exercícios e de aparelhos. Retenção:
**30 dias** para os bancos (`banco/` no bucket). As fotos ficam em `fotos-alunos/`.

**6.5 Restaurar um backup do R2:**

1. Baixe o arquivo `banco/rosamaria-AAAA-MM-DDTHH-MM-SSZ.db.enc` pelo painel da Cloudflare, com a
   conta do Allan (a chave do servidor só grava). Escolha o mais recente anterior ao problema.
2. No computador do Allan, crie um arquivo temporário com a chave privada (copiada do gerenciador de
   senhas), restaure e **apague o arquivo da chave logo depois**:
   ```bat
   node scripts\restaurar-backup.mjs C:\caminho\rosamaria-AAAA.db.enc C:\caminho\privada-temp.pem C:\caminho\restaurado.db
   del C:\caminho\privada-temp.pem
   ```
   A saída (`restaurado.db`) não pode existir antes. Se o arquivo não abrir (chave errada, corrompido ou
   formato errado), o script responde `BKP-201` e não altera nada.
3. Envie o `restaurado.db` para o servidor: `scp C:\caminho\restaurado.db oracle:/tmp/restaurado.db`.
4. Confirme com o Allan o que se perde (tudo o que foi gravado depois da data do backup). Depois:
   ```sh
   sudo systemctl stop rosa
   sudo -u rosa sh -c 'mkdir -p /home/rosa/app/data/antes-da-restauracao-$(date +%Y%m%d-%H%M%S) && cp /home/rosa/app/data/rosamaria.db* /home/rosa/app/data/antes-da-restauracao-*/'
   sudo install -o rosa -g rosa -m 600 /tmp/restaurado.db /home/rosa/app/data/rosamaria.db
   sudo -u rosa rm -f /home/rosa/app/data/rosamaria.db-wal /home/rosa/app/data/rosamaria.db-shm
   rm /tmp/restaurado.db
   sudo systemctl start rosa
   curl -fsS http://127.0.0.1:3100/api/health
   ```
5. Fotos: as fotos dos alunos estão em `fotos-alunos/` no bucket, com o caminho relativo a
   `uploads/alunos`. Baixe as que faltarem e copie para `/home/rosa/app/data/uploads/alunos/` mantendo as
   pastas, com dono `rosa`. Fotos que não existirem no bucket mostram "sem foto" e a Rosa tira de novo.
6. Conferir no app: entrar, abrir alguns alunos e a agenda do dia.

**6.6 Trocar a chave pública ou as credenciais do R2:** gerar um novo par (6.2) e guardar a privada antiga
(os backups já enviados continuam precisando dela); trocar a chave de gravação no R2, atualizar o `.env`,
reiniciar e revogar a chave antiga. Registrar a data da troca.

## 7. Se o app cair ou não responder

Comece sempre pelo que está rodando (seção 5). Não mexa no MercadoFácil, nem nos outros blocos do Caddy.

| Sintoma | O que olhar | O que fazer |
| --- | --- | --- |
| Site não abre, o app está parado | `systemctl status rosa --no-pager` e `journalctl -u rosa -n 80 --no-pager` | `sudo systemctl restart rosa`; confira `curl -fsS http://127.0.0.1:3100/api/health` |
| Reinicia em loop e desiste | o erro no journal (`.env` faltando, porta 3100 ocupada: `ss -ltn \| grep 3100`) | corrigir a causa; depois `sudo systemctl reset-failed rosa` e `sudo systemctl start rosa` |
| Memória: o app some de vez em quando | `free -m`; `journalctl -u rosa` com "Killed" ou "out of memory" | o serviço tem teto de 400 MB e reinicia sozinho. Se for frequente, avisar o Allan antes de mudar o limite |
| HTTPS não abre, o app responde por dentro | `systemctl status caddy --no-pager` | `sudo caddy validate --config /etc/caddy/Caddyfile`; se passar, `sudo systemctl reload caddy`. Se não passar, não recarregue |
| Porta 80 ou 443 bloqueada | `sudo iptables -L INPUT -n --line-numbers` | liberar as portas na regra da Oracle e no iptables; o Allan faz a parte do painel |
| Disco cheio | `df -h /`; `du -sh /home/rosa/app/*`; `journalctl --disk-usage` | `sudo journalctl --vacuum-size=50M`; não apagar a cópia pré-deploy mais recente; avisar o Allan |
| Banco com erro ou dados faltando | `journalctl -u rosa` e o painel (Saúde) | restaurar: `-Voltar` não resolve banco; use a seção 3 (pré-deploy) ou a 6.5 (R2), com a confirmação do Allan |
| Backup falhando | painel (Backup): `BKP-101`, `BKP-202` ou `BKP-901` | ver `docs/suporte/codigos-de-erro.md`; `BKP-901` também aparece depois de queda no meio do backup |
| Depois de mudar o `.env` nada muda | o serviço não releu | `sudo systemctl restart rosa` |

## 8. Trocar o endereço (IP ou domínio)

O endereço aparece em quatro lugares. Trocar o IP ou o domínio exige editar todos:
1. `deploy/oracle/Caddyfile.oracle` (o bloco do site) e o `/etc/caddy/Caddyfile` do servidor;
2. `deploy/oracle/atualizar.sh` (variável `DOMINIO`);
3. `docs/arquitetura/openapi.yaml` (`servers:`);
4. `android/src/br/com/rosamaria/atendimento/ServerConfig.java` (URL do APK): gerar um APK novo e
   reinstalar nos celulares.
Depois, rodar o `publicar.ps1` e conferir o `/api/health` pelo novo endereço.
Domínio próprio: item 7 de `docs/arquitetura/implementacoes-futuras.md`.

## 9. Pendências e atenção

- O `atualizar.sh` usa `sudo -n systemctl restart rosa` e `sudo -n -u rosa`: o usuário `ubuntu`
  precisa de sudo sem senha (padrão nas imagens da Oracle; conferir com `sudo -n true`).
- O usuário `rosa` não tem login e não tem sudo. Ele só lê e grava em `/home/rosa/app`.
- O APK (`rosa-maria-mobile.apk`) não vai no pacote. Se o app precisar servir o APK por esta máquina,
  enviar à mão para `/home/rosa/app/data/` e ajustar o dono com `sudo chown rosa:rosa`.
- Fotos (`data/uploads`) ficam na pasta de dados (`/home/rosa/app/data`) e não são apagadas pelo deploy.
- As cópias de `backups-pre-deploy` são bancos inteiros em texto claro, no mesmo disco, com dados de saúde.
  Não estão no R2 e **não são cifradas de propósito**: o servidor só tem a chave pública e não conseguiria
  restaurar. A proteção é: pasta 700 e arquivos 600 (só o `rosa` lê), no máximo 3 cópias e apagamento após
  7 dias. Ver `docs/arquitetura/pendencias-de-decisao.md`.
- `AUTH_DEFAULT_PASSWORD` é lida pelo app (se não houver nenhum usuário, cria a conta inicial com essa senha).
  Ela não está no `env.exemplo` de propósito: não usar em produção. Crie as contas com os comandos da seção 1.
- O backup automático só sai com o R2 e a chave pública configurados (seção 6).
