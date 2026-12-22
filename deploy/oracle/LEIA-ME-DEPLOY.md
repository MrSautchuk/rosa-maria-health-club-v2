# Deploy na Oracle (sem Docker)

Endereço fixo: **https://rosamaria.204.216.176.48.sslip.io** (HTTPS automático pelo Caddy).
Pasta no servidor: `/home/ubuntu/rosa-v2` (releases, data, envio e o link `current`).
O app antigo da Rosa (`/home/ubuntu/rosa-maria-health-club`) e o MercadoFácil **não são mexidos**.

Arquivos desta pasta:

| Arquivo | Onde roda | Para que |
| --- | --- | --- |
| `publicar.ps1` | Windows do Allan | build, pacote, envio e chamada do `atualizar.sh` |
| `atualizar.sh` | servidor | cria a release, ensaia, troca `current`, confere e reverte se falhar |
| `rosa.service` | servidor (`/etc/systemd/system`) | serviço do app |
| `Caddyfile.oracle` | servidor (`/etc/caddy/Caddyfile`) | HTTPS e proxy |
| `journald-rosa.conf` | servidor (`/etc/systemd/journald.conf.d/rosa.conf`) | limita o log a 50 MB |
| `env.exemplo` | modelo do `.env` | copiar para `/home/ubuntu/rosa-v2/.env` |
| `backup-banco.mjs` | enviado dentro do pacote | cópia do banco (usado pelo `atualizar.sh`) |

## 1. Primeira instalação

**A. Preparar a máquina (uma vez)**

1. Pastas e `.env`:
   ```sh
   mkdir -p ~/rosa-v2/releases ~/rosa-v2/data ~/rosa-v2/envio
   nano ~/rosa-v2/.env          # copiar o conteúdo de env.exemplo
   chmod 600 ~/rosa-v2/.env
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

Isso envia tudo para `~/rosa-v2/envio`, instala a release e **não inicia o serviço**.

**C. Configurar no servidor**

1. Serviço, log e Caddy (copiar sem apagar nada):
   ```sh
   sudo cp ~/rosa-v2/envio/rosa.service /etc/systemd/system/rosa.service
   sudo systemctl daemon-reload
   sudo mkdir -p /etc/systemd/journald.conf.d
   sudo cp ~/rosa-v2/envio/journald-rosa.conf /etc/systemd/journald.conf.d/rosa.conf
   sudo systemctl restart systemd-journald
   sudo sh -c 'cat ~/rosa-v2/envio/Caddyfile.oracle >> /etc/caddy/Caddyfile'
   sudo caddy validate --config /etc/caddy/Caddyfile && sudo systemctl reload caddy
   ```
   Se a validação falhar, não recarregue: corrija o trecho colado no fim do Caddyfile.
2. **Criar o primeiro usuário antes de subir o serviço.** Sem usuário, o app cria uma conta
   `rosa` com senha que não aparece no log.
   ```sh
   set +o history                      # a senha digitada não entra no histórico do shell
   cd ~/rosa-v2/current
   set -a; . ~/rosa-v2/.env; set +a
   node scripts/manage-users.js create rosa "SENHA_PROVISORIA" "Rosa Maria" "Personal Trainer"
   set -o history
   ```
   A senha é provisória: a Rosa troca no primeiro acesso. Nunca escreva a senha em arquivo.
3. **Marcar o banco como inicializado.** Sem isso, o primeiro start carrega dados de demonstração.
   ```sh
   cd ~/rosa-v2/current && set -a && . ~/rosa-v2/.env && set +a
   node --input-type=module - <<'EOF'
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

O script faz o build, empacota, envia e roda o `atualizar.sh`, que:

1. cria a release e roda `npm ci --omit=dev`;
2. copia o banco para `~/rosa-v2/data/backups-pre-deploy/` (sem parar o app);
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
cp ~/rosa-v2/data/backups-pre-deploy/rosamaria-AAAAMMDD-HHMMSS.db ~/rosa-v2/data/rosamaria.db
rm -f ~/rosa-v2/data/rosamaria.db-wal ~/rosa-v2/data/rosamaria.db-shm
sudo systemctl start rosa
```

## 4. Criar mais usuários

Mesmo comando da etapa 1C2, com o `current` e o `.env` carregados. Para desativar ou trocar senha:
`node scripts/manage-users.js passwd <usuario> <novaSenha>` (o `passwd` também força a troca no próximo acesso).

## 5. Conferir o que está rodando

```sh
systemctl status rosa --no-pager
journalctl -u rosa -n 80 --no-pager
journalctl --disk-usage                 # deve ficar abaixo de 50M
free -m                                 # RAM e swap
```

## Pendências e atenção

- O `atualizar.sh` usa `sudo -n systemctl restart rosa`: o usuário `ubuntu` precisa de sudo sem senha
  (padrão nas imagens da Oracle; conferir com `sudo -n true`).
- O APK (`rosa-maria-mobile.apk`) não vai no pacote. Se o app precisar servir o APK por esta máquina,
  enviar à mão para `~/rosa-v2/data/`.
- Fotos (`data/uploads`) ficam na pasta de dados e não são apagadas pelo deploy.
- Backup diário para outra hospedagem: ver ADR-0014 (ainda não implementado aqui).
