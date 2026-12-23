# ADR-0014: Backup diário criptografado em outra hospedagem

**Status:** ACEITO (23/12/2026: decisões do Allan de 20/12, 21/12 e 22/12; código implementado). Inativo em produção até criar o bucket R2 e preencher as variáveis `BACKUP_R2_*` no `.env` da Oracle. Antes: PROPOSTO (20/12/2026) ·
**Data:** 20/12/2026 · **Substitui:** ADR-0005 e ADR-0010 · **Card:** #35

## Contexto

O sistema roda na Oracle, numa máquina fraca. Se ela for apagada, o disco falhar ou a conta for
bloqueada, os dados somem junto com o único backup. Os dados incluem avaliações de saúde das alunas
(LGPD), então a cópia nunca pode sair do servidor sem criptografia.

## Decisão (direção do Allan)

1. Um **cron na máquina da Oracle** gera a cópia todo dia: `rosamaria.db` (cópia consistente do SQLite,
   com `VACUUM INTO` ou a API de backup, nunca copiando o arquivo aberto) e as fotos dos alunos
   (subpasta `uploads/alunos/`, a implementar) e os laudos da nutricionista, quando existirem.
2. A cópia é **criptografada antes de sair** (sem compressão no código atual) e enviada para o **Cloudflare R2**, em outro
   provedor. Assim a perda da Oracle não leva os backups. Plano gratuito de 10 GB; acima disso, cerca de
   US$ 0,015 por GB ao mês; saída de dados grátis.
3. A **chave de decriptografia** (privada) fica só com o Allan, fora do servidor, para a recuperação. O
   servidor guarda só a chave pública.

## O que entra e o que não entra

- **Entra:** o banco (cópia segura, `VACUUM INTO`), por inteiro todo dia; as fotos dos alunos e os laudos
  da nutricionista, enviados de forma incremental (só os novos, cada arquivo trancado uma vez).
- **Não entra:** as fotos de exercícios e aparelhos (`uploads/` atual). Se houver perda, a Rosa tira de
  novo.
- **Retenção:** 30 dias para os backups do banco.

## Como criptografar (proposta original; superada)

**Decidido (implementação):** RSA-OAEP + AES-256-GCM, em `server/services/backup/crypto.js`. O texto abaixo, com o `age`, é a proposta de 20/12/2026 e não foi adotado.

Criptografia com **chave pública** (por exemplo `age`): o servidor guarda só a chave **pública**, que
tranca mas não abre. A chave **privada** fica com o Allan. Se invadirem a Oracle ou a hospedagem do
backup, não conseguem ler as cópias. Com uma senha única guardada no servidor, quem invade o servidor
leria tudo.

**Risco:** perdeu a chave privada, perdeu os backups. Guardar em pelo menos dois lugares (gerenciador de
senhas e cópia impressa), nunca no repositório nem na Oracle.

## A decidir

| Item | Sugestão |
| --- | --- |
| Hospedagem do backup | (superado em 21/12/2026) adiada até o software estar pronto |
| Hospedagem do backup | Decidido (21/12/2026): Cloudflare R2, acessado por chave só de gravação |
| Frequência | Diária, de madrugada |
| Retenção | Decidido (21/12/2026): 30 dias para o banco; regra para as fotos e laudos fica a definir |
| Aviso de falha | Implementado: o painel do superuser mostra o alerta depois de 26 h sem backup bom (`BKP-901`). Sem e-mail |
| Teste de restauração | Restaurar numa máquina limpa antes da homologação e uma vez por mês |

## Consequências

- Some o e-mail de backup, a senha de app do Google e o código de recuperação.
- O contrato `/backup/password` e `/backup/restore` previsto aqui não existe: nenhuma das duas rotas foi criada. O contrato atual de backup é `GET /backup` e `POST /backup/run` (só superuser).
- Backup sem teste de restauração não vale: o teste entra nos critérios de aceite do card.

## Implementação (card #115, 22/12/2026)

**O que ficou (código):**

- `server/services/backup/crypto.js`: cifragem híbrida. Cada arquivo usa uma chave AES-256-GCM aleatória, trancada
  com a chave pública RSA-OAEP (SHA-256). Formato: `ROSABKP` + versão 1 + tamanho da chave trancada + chave
  trancada + IV + tag + texto cifrado. O cabeçalho entra como dado autenticado (AAD).
- `server/services/backup/r2-client.js`: cliente mínimo do R2 (API S3) com assinatura SigV4 feita com `node:crypto`
  e `fetch`. Sem SDK. A assinatura confere com o exemplo oficial da AWS (teste `tests/backup-r2.test.js`).
- `server/services/backup/backup.js`: execução (`VACUUM INTO` + `integrity_check`, criptografia, envio), fotos
  incrementais, retenção, status no painel do superuser (sem aviso na central da Rosa: `backup.js` diz isso expressamente), `getBackupStatus()` (usado pelo painel e por `GET /backup`) e o job
  diário (`startBackupScheduler`). Tabelas novas: `backup_runs` e `backup_photos` (em `server/migrations.js`).
- `POST /backup/run` e `GET /backup` (só superuser), em `server/app.js`, `shared/domain/permissions.js` e
  `docs/arquitetura/openapi.yaml` (editado à mão).
- `scripts/restaurar-backup.mjs`: gera o par de chaves e abre/restaura um arquivo com a chave privada.

**O que entra:** o banco inteiro todo dia (retenção de 30 dias) e as fotos de `uploads/alunos/` (cada arquivo uma vez).
Fotos de exercícios não entram. Pasta de alunos ausente conta como vazia.

**Configuração (`.env` do servidor):**

| Variável | Conteúdo |
| --- | --- |
| `BACKUP_R2_ENDPOINT` | endereço da API S3 do R2 (`https://<conta>.r2.cloudflarestorage.com`) |
| `BACKUP_R2_BUCKET` | nome do bucket |
| `BACKUP_R2_ACCESS_KEY_ID` e `BACKUP_R2_SECRET_ACCESS_KEY` | chave de API do R2 só de gravação |
| `BACKUP_CHAVE_PUBLICA_ARQUIVO` | caminho do arquivo `.pem` com a chave PÚBLICA |

Horário do job: setting `backup_time` (HH:MM), padrão 03:00. Sem o setting, vale 03:00.

**Como o Allan gera o par de chaves (uma vez, no computador dele):**

```
node scripts/restaurar-backup.mjs --gerar-par-de-chaves C:\caminho\backup-publica.pem
```

A chave pública vai para o arquivo indicado (que o servidor usa). A chave PRIVADA é impressa no terminal uma
única vez: copie para o gerenciador de senhas e uma cópia impressa. Ela nunca é gravada em arquivo, nunca vai
para o repositório e nunca vai para o servidor. Perdeu a privada, perdeu os backups.

**Como restaurar:**

```
node scripts/restaurar-backup.mjs <arquivo.enc> <chave-privada.pem> <saida.db>
```

A saída não pode existir. Um arquivo que não abre (chave errada, corrompido ou fora do formato) dá BKP-201 e nada
é alterado. Para restaurar de verdade, copie o `.db` conferido para o lugar do banco com o servidor parado.

**Decisões tomadas na implementação (para revisar):**

- Retenção: só 30 dias do banco, como decidido pelo Allan. O contrato tinha "12 mensais", que saiu do yaml.
- Alerta "26 h sem backup ok" usa BKP-901, porque a lista oficial não tem código para "o job não rodou".
- Foto alterada com o mesmo nome não é reenviada (o controle é pelo caminho do arquivo).
- Falha no dia não é repetida até o próximo horário (o aviso na central fica até um backup dar certo).
- Testes usam R2 de mentira em memória e fetch falso: nenhuma credencial e nenhuma rede real. O primeiro envio
  de verdade ao R2 ainda precisa ser feito com o bucket real (teste de restauração em máquina limpa, RF-14).
