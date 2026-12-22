# Deploy na Oracle (sem Docker)

Endereço fixo: **https://rosamaria.204.216.176.48.sslip.io** (HTTPS automático pelo Caddy).
Pasta do app no servidor: `/home/rosa/app` (releases, data, o link `current` e o `.env`).
O app roda com o usuário próprio **`rosa`** (sistema, sem login, pasta em modo 750), isolado do
usuário `ubuntu` (que é o do SSH e do MercadoFácil). O usuário `rosa` e o Node 22 em `/opt/node22`
**já estão criados**: não precisa criar de novo.
O app antigo da Rosa (`/home/ubuntu/rosa-maria-health-club`) e o MercadoFácil **não são mexidos**.

Arquivos desta pasta:

| Arquivo | Onde roda | Para que |
| --- | --- | --- |
| `publicar.ps1` | Windows do Allan | build, pacote, envio para `/tmp/rosa-pacote` e chamada do `atualizar.sh` |
| `atualizar.sh` | servidor (como `ubuntu`) | cria a release como `rosa`, ensaia, troca `current`, confere e reverte se falhar |
| `rosa.service` | servidor (`/etc/systemd/system`) | serviço do app (roda como `rosa`) |
| `Caddyfile.oracle` | servidor (`/etc/caddy/Caddyfile`) | HTTPS e proxy |
| `journald-rosa.conf` | servidor (`/etc/systemd/journald.conf.d/rosa.conf`) | limita o log a 50 MB |
| `env.exemplo` | modelo do `.env` | copiar para `/home/rosa/app/.env` |
| `backup-banco.mjs` | enviado dentro do pacote | cópia do banco (usado pelo `atualizar.sh`) |

Quem conecta é sempre o `ubuntu` (alias `oracle`). Como `rosa` não tem login, o `publicar.ps1` envia
os arquivos para `/tmp/rosa-pacote` (pasta que o `rosa` consegue ler) e o `atualizar.sh`, rodando como
`ubuntu` com `sudo`, faz as tarefas da pasta do app com `sudo -u rosa`.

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

**B. Enviar a versão (no Windows, na raiz do projeto)**

```bat
powershell -NoProfile -ExecutionPolicy Bypass -File deploy\oracle\publicar.ps1 -PrimeiraVez
```

Isso envia tudo para `/tmp/rosa-pacote`, instala a release em `/home/rosa/app/releases` (como `rosa`,
com as dependências de produção) e **não inicia o serviço**.

**C. Configurar no servidor**

1. Serviço, log e Caddy (copiar sem apagar nada):
   ```sh
   sudo cp /tmp/rosa-pacote/rosa.service /etc/systemd/system/rosa.service
   sudo systemctl daemon-reload
   sudo mkdir -p /etc/systemd/journald.conf.d
   sudo cp /tmp/rosa-pacote/journald-rosa.conf /etc/systemd/journald.conf.d/rosa.conf
   sudo systemctl restart systemd-journald
   sudo sh -c 'cat /tmp/rosa-pacote/Caddyfile.oracle >> /etc/caddy/Caddyfile'
   sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy
   ```
   Se a validação falhar, não recarregue: corrija o trecho colado no fim do Caddyfile.
   Se `/tmp/rosa-pacote` tiver sido limpo (reinício da máquina), rode o `publicar.ps1` de novo antes.
2. **Criar o primeiro usuário antes de subir o serviço.** Sem usuário, o app cria uma conta
   `rosa` com senha que não aparece no log. O comando roda como `rosa`, com o banco em `/home/rosa/app/data`:
   ```sh
   set +o history                      # a senha digitada não entra no histórico do shell
   cd /tmp && sudo -u rosa -H env DATA_DIR=/home/rosa/app/data \
     /opt/node22/bin/node /home/rosa/app/current/scripts/manage-users.js \
     create rosa "SENHA_PROVISORIA" "Rosa Maria" "Personal Trainer"
   set -o history
   ```
   A senha é provisória: a Rosa troca no primeiro acesso. Nunca escreva a senha em arquivo.
3. **Marcar o banco como inicializado.** Sem isso, o primeiro start carrega dados de demonstração.
   ```sh
   cd /tmp && sudo -u rosa -H env DATA_DIR=/home/rosa/app/data /opt/node22/bin/node --input-type=module - <<'EOF'
   import { DatabaseSync } from 'node:sqlite';
   const db = new DatabaseSync(process.env.DATA_DIR + '/rosamaria.db');
   db.exec("INSERT OR IGNORE INTO settings (key, value) VALUES ('initialized', '1')");
   db.close();
   EOF
   ```
4. Subir o serviço:
   ```sh
   sudo systemctl enable --now rosa
   systemctl status rosa --no-pager
   curl -fsS http://127.0.0.1:3100/api/health
   ```
   Depois, abrir https://rosamaria.204.216.176.48.sslip.io no navegador.

## 2. Publicar uma nova versão

No Windows, na raiz do projeto:

```bat
powershell -NoProfile -ExecutionPolicy Bypass -File deploy\oracle\publicar.ps1
```

O script faz o build, empacota, envia para `/tmp/rosa-pacote` e roda o `atualizar.sh`, que:

1. cria a release (como `rosa`) e roda `npm ci --omit=dev`;
2. copia o banco para `/home/rosa/app/data/backups-pre-deploy/` (sem parar o app);
3. ensaia a versão nova numa cópia do banco (as migrações rodam ali). Se falhar, nada muda;
4. troca o link `current`, reinicia o serviço e confere `/api/health`;
5. se a versão nova não responder, volta sozinha para a anterior.

Guarda as 3 últimas releases e os 10 últimos backups pré-deploy.

Se o `.service` ou o Caddyfile mudarem, copie de novo com os comandos da etapa 1C.

## 3. Voltar para a versão anterior

```bat
powershell -NoProfile -ExecutionPolicy Bypass -File deploy\oracle\publicar.ps1 -Voltar
```

Isso só troca a versão. **O banco não volta sozinho.** Se for preciso restaurar um backup:

```sh
sudo systemctl stop rosa
sudo -u rosa cp /home/rosa/app/data/backups-pre-deploy/rosamaria-AAAAMMDD-HHMMSS.db /home/rosa/app/data/rosamaria.db
sudo -u rosa rm -f /home/rosa/app/data/rosamaria.db-wal /home/rosa/app/data/rosamaria.db-shm
sudo systemctl start rosa
```

## 4. Criar mais usuários

Mesmo comando da etapa 1C2 (`create`), trocando os dados. Para desativar ou trocar senha:
`sudo -u rosa -H env DATA_DIR=/home/rosa/app/data /opt/node22/bin/node /home/rosa/app/current/scripts/manage-users.js passwd <usuario> <novaSenha>`
(o `passwd` também força a troca no próximo acesso).

## 5. Conferir o que está rodando

```sh
systemctl status rosa --no-pager
journalctl -u rosa -n 80 --no-pager
journalctl --disk-usage                 # deve ficar abaixo de 50M
free -m                                 # RAM e swap
```

## Pendências e atenção

- O `atualizar.sh` usa `sudo -n systemctl restart rosa` e `sudo -n -u rosa`: o usuário `ubuntu`
  precisa de sudo sem senha (padrão nas imagens da Oracle; conferir com `sudo -n true`).
- O usuário `rosa` não tem login e não tem sudo. Ele só lê e grava em `/home/rosa/app`.
- O APK (`rosa-maria-mobile.apk`) não vai no pacote. Se o app precisar servir o APK por esta máquina,
  enviar à mão para `/home/rosa/app/data/` e ajustar o dono com `sudo chown rosa:rosa`.
- Fotos (`data/uploads`) ficam na pasta de dados (`/home/rosa/app/data`) e não são apagadas pelo deploy.
- Backup diário para outra hospedagem: ver ADR-0014 (ainda não implementado aqui).
