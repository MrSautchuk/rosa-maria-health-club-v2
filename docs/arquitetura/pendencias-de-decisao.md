# Pendências de decisão (Allan)

Lista do que depende de uma decisão sua. Onde o texto de arquitetura, suporte ou deploy não pode
afirmar nada sem você, ele traz a marca `[DECISÃO PENDENTE DO ALLAN: ...]` e aponta para cá.
Quando você decidir, o item sai desta lista e o documento citado é atualizado no mesmo PR.

Data da lista: 23/12/2026.

## Decisões

| # | Assunto | Onde está no documento | O que decidir |
| --- | --- | --- | --- |
| 1 | `POST /demo/clear` e `POST /demo/reset` apagam **todos** os alunos, exercícios, treinos e fotos, e a personal pode usar (`shared/domain/permissions.js`). Isso contradiz "só o superuser exclui aluno ou usuário" | `openapi.yaml`, `LEIA-ME.md` (seção 8), `modelo-de-dados.md` | Restringir ao superuser, ou tirar a opção do painel da personal? |
| 2 | ADR-0007 (migrations) diz "Aceito" com `up`/`down`, mas o código usa `migrate()` idempotente e `PRAGMA user_version` | `adr/0007-migrations-sqlite.md`, `adr/README.md` | Marcar como "não implementado" ou aceitar o mecanismo atual num ADR novo? |
| 3 | Horário do backup diário: código e contrato usam 03:00; a spec (CA-14.1) diz 05:00 | `modelo-de-dados.md` §4.13, `adr/0014` | 03:00 ou 05:00? |
| 4 | Aviso `device_stale` (celular sem sincronizar há 72 h, CA-17.4): o job `server/jobs/device-stale-check.js` não existe | `adr/0011`, `openapi.yaml` (kind `device_stale`), `modelo-de-dados.md` §4.11 | Implementar o job ou descartar o aviso de 3 dias? |
| 5 | `assessments.origin` e `assessments.received_at` estavam no plano, mas não existem no banco | `modelo-de-dados.md` §4.10 | Acrescentar as colunas (migração) ou tirar do modelo? |
| 6 | `devices.access_code_version_seen` é coluna morta (sem código de acesso desde a ADR-0012) | `modelo-de-dados.md` §4.5 | Aprovar a remoção por `DROP COLUMN` numa migração? |
| 7 | As cópias `backups-pre-deploy/*.db` (em `/home/rosa/app/data`, no servidor) são bancos inteiros em texto puro, com dados de saúde, e fora do R2 | `LEIA-ME-DEPLOY.md` §9 | Criptografar com a chave pública, ou apagar depois de N dias? Quantos dias? |
| 8 | Política de ids que nunca voltam: hoje valem para 12 tabelas (AUTOINCREMENT). Faltam `users`, `exercises`, `blocks`, `measurement_types`, `audit_log` e `error_log` | `modelo-de-dados.md` §4.15 | Estender a regra a essas tabelas? |
| 9 | Arquivos de Docker que não são usados na Oracle: `Dockerfile`, `.dockerignore`, `deploy/Caddyfile`, `deploy/docker-compose.yml` | `adr/0001`, `estrutura.md` §2 | Apagar agora? (Não foi apagado: fora do escopo deste card.) |
| 10 | `adr/0013-pre-homologacao-oracle.md` é temporário ("apagar depois da homologação") | `adr/0013` | A homologação já foi registrada? Se sim, apagar o arquivo? |
| 11 | A cópia do backup leva as linhas de `sessions` (tokens em hash). O plano previa apagá-las | `modelo-de-dados.md` §9 | Manter ou apagar as sessões da cópia? |
| 12 | Disco: o alerta DISK-301 hoje aparece só no painel do superuser, e o texto do catálogo diz "computador" | `docs/suporte/codigos-de-erro.md` | Mostrar o alerta à Rosa? Qual texto? |
| 13 | Decisão (e) "criptografia só em trânsito" conflita com a (f) "backup cifrado em repouso" (R2) | `adr/0014` (não há frase de segurança ainda) | Redigir a frase exata no documento de segurança? |
| 14 | `docs/designs/portal-nutricionista-evolucao.md` e `docs/spec/painel-administrativo.md` citam o SaaS (plataforma de treinos, pausado) | `docs/designs/`, `docs/spec/` (fora deste card) | Tirar a menção ou marcar como "ideia futura, fora do escopo"? |
| 15 | Checklist de segurança e autorização de pentest: `docs/seguranca/` não existe (o ADR-0013 aponta para `docs/seguranca/autorizacao-pentest.md`) | `LEIA-ME.md` §9, `adr/0013` item 10 | Criar a pasta agora ou depois do primeiro deploy estável? |

## Pendências operacionais (não são decisões)

- **Bucket do R2 e chave de gravação** (você disse que cria hoje à noite): sem isso o backup diário falha com `BKP-101`.
  Depois de criar: preencher `BACKUP_R2_*` no `.env` da Oracle, gerar o par de chaves e enviar a pública (`LEIA-ME-DEPLOY.md`, seção 6).
- **Primeiro envio real ao R2 e teste de restauração em máquina limpa** (ADR-0014): ainda não feitos.
- **Teste de restauração mensal** (ADR-0014): a definir.

## Fora deste card (código e scripts; para outro card)

- `server/services/system.js` e `shared/domain/error-codes.js`: o texto do BKP-101 (`userAction`) manda "confira a internet
  do computador", mas o backup roda no servidor. Texto do DISK-301 diz "computador".
- `server/app.js`: o erro `entity.too.large` responde "máximo 5 MB"; o limite de JSON é 200 KB.
- `server/app.js` e `shared/domain/permissions.js`: remover `POST /demo/clear` e `POST /demo/reset` da personal (item 1).
- `server/migrations.js`: migração para remover `access_code_version_seen` (item 6) e ids (item 8), se aprovados.
- `scripts/gen-openapi.mjs`: apaga as edições manuais do `openapi.yaml`. Apagar ou pôr aviso "NÃO RODAR".
- `deploy/oracle/rosa.service` (linha `Documentation=`): aponta para um arquivo que o `publicar.ps1` não envia.
- `deploy/oracle/atualizar.sh` (linha 146, mensagem do `-Voltar`): diz que o banco não foi revertido, sem avisar da perda.
- `env.exemplo` da raiz e `deploy/oracle/env.exemplo`: dois modelos. Unificar no de deploy.
- `scripts/windows/iniciar.ps1`: nome e atalho sugerem que é "o sistema"; é o modo local de desenvolvimento.
- `server/services/devices.js`: não cria o aviso `device_stale` (item 4).
