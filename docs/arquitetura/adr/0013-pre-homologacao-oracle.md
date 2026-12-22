# ADR-0013: Lista do que trocar antes de subir para a Oracle (TEMPORÁRIO)

**Status:** TEMPORÁRIO. Apagar este arquivo depois da homologação na Oracle. · **Data:** 19/12/2026

Hoje o desenvolvimento e os testes usam **localhost**. A hospedagem final é uma máquina na Oracle.
Tudo o que muda na subida fica nesta lista. Conferir item por item antes de homologar.

| # | O que trocar | Hoje (teste) | Na Oracle | Onde |
| --- | --- | --- | --- | --- |
| 1 | URL padrão do app Android | `http://localhost:3000` (ou `--url http://IP:porta` no build) | `https://rosamaria.204.216.176.48.sslip.io` (valor que estava no repositório antigo; confirmar se ainda é este) | `android/src/br/com/rosamaria/atendimento/ServerConfig.java`, gerado por `npm run build:apk -- --url <URL>`. Endereço fixo decidido em 21/12/2026 (ver `deploy/oracle/LEIA-ME-DEPLOY.md`); a URL do APK só muda no deploy final, não agora |
| 2 | Gerar e reinstalar o APK | APK de teste | APK novo com a URL da Oracle; desinstalar o de teste antes | `npm run build:apk`, `data/rosa-maria-mobile.apk` |
| 3 | Senha do keystore | `.env` local | `.env` do build, nunca no servidor; guardar keystore e senha em lugar seguro | `APK_KEYSTORE_PASSWORD` |
| 4 | HTTPS | certificado da rede local (`server/certs.js`) | certificado público do Let's Encrypt, emitido e renovado sozinho pelo Caddy (ou Nginx + certbot); o certificado local e o instalador dele deixam de ser usados; `HTTPS_PORT=0` | `deploy/oracle/Caddyfile.oracle` (bloco a acrescentar ao Caddy da máquina, endereço sslip.io decidido em 21/12/2026); `deploy/Caddyfile` é do Docker e fica de fora; variável `HTTPS_PORT` |
| 5 | Pasta de dados e backup | `./data` | `DATA_DIR` fora do código, com backup do `rosamaria.db` e de `uploads/` | variável `DATA_DIR` |
| 4 | HTTPS | certificado da rede local (`server/certs.js`) | certificado público do Let's Encrypt, emitido e renovado sozinho pelo Caddy (ou Nginx + certbot); o certificado local e o instalador dele deixam de ser usados; `HTTPS_PORT=0` | `deploy/Caddyfile`, variável `HTTPS_PORT` |
| 5 | Pasta de dados e backup | `./data` | `DATA_DIR` fora do código, com backup do `rosamaria.db` e das fotos dos alunos (`uploads/alunos/`) | variável `DATA_DIR` |
| 6 | Contas de acesso | senha provisória do terminal, dados de demonstração | apagar demonstração, criar usuários reais, trocar senhas provisórias | `npm run users`, Configurações |
| 7 | Contrato da API | `servers:` do `openapi.yaml` aponta para o local | acrescentar a URL da Oracle | `docs/arquitetura/openapi.yaml` |
| 8 | Integrações (e-mail etc.) | dublês nos testes | contas e chaves reais, todas juntas no fim | `.env` do servidor |
| 9 | Firewall e porta | liberação da rede local do Windows | regras de segurança da Oracle (portas 80 e 443) | painel da Oracle |
| 10 | Pentest | não rodar | só com a autorização assinada | `docs/seguranca/autorizacao-pentest.md` |
| 11 | Deploy **sem Docker** | n/a | Node 22 + um gerenciador de processo (systemd) + Caddy; a pasta `deploy/` é de Docker e fica de fora. O app roda com o usuário próprio `rosa` (sistema, sem login, `/home/rosa/app` em 750, `.env` em 600), isolado do `ubuntu` do MercadoFácil; o Node 22 de uso comum fica em `/opt/node22` (legível por todos) | máquina da Oracle, arquivos em `deploy/oracle/` (`rosa.service`, `atualizar.sh`, `publicar.ps1`, `LEIA-ME-DEPLOY.md`); o build roda no computador e o servidor só recebe o pacote em `/tmp/rosa-pacote`, que o `atualizar.sh` (como `ubuntu`, com `sudo -u rosa`) instala |
| 12 | Backup | nenhum | cron criptografado para outra hospedagem, ver ADR-0014 | cron na Oracle |
| 13 | Máquina | — | **Só a Oracle pequena** (micro, 954 MB de RAM, Always Free). Decisão do Allan (20/12/2026): não contar com a máquina ARM, a chance de o robô pescá-la é remota. Acesso: `ssh oracle` (atalho em `~/.ssh/config`) | `docs/arquitetura/adr/0001-stack.md` |
| 12 | Backup | nenhum | cron criptografado para o Cloudflare R2, ver ADR-0014 | cron na Oracle |

Itens novos que aparecerem durante o desenvolvimento entram aqui na mesma hora.
