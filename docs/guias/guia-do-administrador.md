# Guia do administrador

Para o Allan, na função de **administrador** (superuser) do sistema Rosa Maria. Este guia explica o
painel `/admin`, como criar e cuidar de usuários, o que significa cada alerta e o que fazer em cada caso.

Endereço do sistema: **https://rosamaria.204.216.176.48.sslip.io**

> Só o administrador vê o painel. A Rosa (personal) e a nutricionista não veem a área de administração
> nem sabem que ela existe. Para elas, o endereço `/admin` mostra "Página não encontrada".

## Sumário

1. [Como entrar no painel](#1-como-entrar-no-painel)
2. [Saúde do sistema](#2-saúde-do-sistema)
3. [Usuários](#3-usuários)
4. [Erros](#4-erros)
5. [Auditoria](#5-auditoria)
6. [Alunos (exclusão)](#6-alunos-exclusão)
7. [Configurações](#7-configurações)
8. [Papéis de acesso](#8-papéis-de-acesso)
9. [O que significa cada alerta](#9-o-que-significa-cada-alerta)
10. [Backup](#10-backup)
11. [Linha de comando (quando o painel não basta)](#11-linha-de-comando-quando-o-painel-não-basta)

---

## 1. Como entrar no painel

- **No computador:** entre com seu usuário e senha. No menu lateral, abra **Administração**.
- **No celular:** abra o endereço do sistema e entre. Como administrador, a tela inicial já é o painel.
- As abas da área são: **Saúde do sistema**, **Usuários**, **Erros**, **Auditoria** e **Alunos**.
  O link **Configurações do sistema** fica logo abaixo das abas.

Os textos da área são para uso interno e falam em termos simples; os códigos de erro (como `BKP-901`)
aparecem para facilitar a busca.

## 2. Saúde do sistema

Mostra como o servidor está **agora**. A página **não atualiza sozinha** (para não gastar dados do
celular): use o botão **Atualizar** da própria página.

| Cartão | O que mostra |
| --- | --- |
| Versão instalada | Versão do app que está no ar. |
| Espaço livre no disco | GB livres, o total e a porcentagem livre da pasta de dados. |
| Banco de dados | Tamanho do arquivo do banco, em MB. |
| Backup | Último resultado, tamanho, próximo backup previsto e o botão **Fazer backup agora**. |
| Última sincronização com o celular | Hoje mostra "Ainda não ligada.". Ainda não é alimentado. |

**Fazer backup agora** gera uma cópia imediata (o botão mostra "Fazendo backup…" e depois o resultado).
Use antes de mudanças grandes.

Os alertas aparecem no topo da página, em caixas de aviso, com o código entre parênteses.

## 3. Usuários

Lista com busca e filtros (papel e estado). Cada pessoa tem **Editar** e **Mais ações**.

### Criar um usuário

1. Toque em **Novo usuário**.
2. Preencha:
   - **Papel:** Personal, Nutricionista ou Administrador.
   - **Nome** (obrigatório).
   - **Usuário** (obrigatório): pelo menos 3 caracteres, só letras, números, ponto, traço ou sublinhado.
     Exemplo: `maria.silva`.
   - **Contato** (opcional): telefone ou e-mail, só para você localizar a pessoa (até 120 caracteres).
   - **Pessoa ativa:** deixe marcado para ela poder entrar.
3. Salve. O sistema mostra a **senha provisória** uma única vez, com o botão **Copiar senha**.
   Envie a senha à pessoa por um canal seguro e toque em **Já copiei** só depois de copiar.
4. A pessoa troca a senha no primeiro acesso ("Defina sua nova senha").

Se a tela de senha for fechada sem copiar, use **Redefinir senha** (abaixo) para gerar outra.

### Editar um usuário

Em **Editar**, você altera nome, contato, papel e se a pessoa está ativa. Se tentar sair com dados
alterados, o sistema pergunta se quer descartar.

### Mais ações

| Ação | Quando usar | O que acontece |
| --- | --- | --- |
| **Desbloquear** | Só aparece se a conta estiver bloqueada por erros de senha. | Libera a conta na hora. |
| **Redefinir senha** | A pessoa esqueceu a senha ou precisa de uma nova. | Gera uma senha provisória (mostrada uma vez), **encerra as sessões abertas** da pessoa e obriga a troca no próximo acesso. |
| **Excluir** | Quando a conta não deve mais existir. | Apaga a conta. Se a pessoa já tem histórico no sistema, a conta é **desativada** em vez de apagada, para manter o registro. |

### Estados

- **Ativo:** pode entrar.
- **Bloqueado:** errou a senha demais. Use **Desbloquear**.
- **Troca de senha pendente:** entrou com senha provisória e ainda não trocou.
- **Desativado:** não entra. Encerra as sessões dela.

### Regras que o sistema aplica

- Você **não pode** mudar o seu próprio papel, desativar a sua própria conta nem excluir a sua conta.
- **Não é possível** rebaixar, desativar ou excluir o **último administrador ativo**. Sempre deve restar
  um administrador.
- Os botões que não podem ser usados aparecem desabilitados, com o motivo escrito ao lado.

## 4. Erros

Lista dos erros que as pessoas viram na tela. Para achar um caso, digite o **código** que a pessoa
informou (exemplo: `AUTH-306`) no campo **Código**.

- Cada registro mostra quando aconteceu, o código, a tela (rota) e uma descrição curta.
- Os registros são apagados depois do prazo de retenção (padrão 90 dias; mínimo 30). Veja
  [Configurações](#7-configurações).
- A lista de códigos e o que fazer em cada um está em `docs/suporte/codigos-de-erro.md`.

## 5. Auditoria

Trilha das ações importantes: quem fez o quê e quando. Filtros por **Ação**, por **Pessoa** e por período
(a data final não pode ser antes da inicial).

Ações registradas (nomes que aparecem na tela):

- Entrou no sistema / Não conseguiu entrar (login e falha de login)
- Trocou a própria senha
- Criou, alterou, desativou, excluiu ou desbloqueou usuário
- Redefiniu a senha de um usuário
- Excluiu aluno
- Alterou configurações (do sistema e da nutricionista)
- Encerrou uma sessão própria / Revogou um celular

A auditoria também é apagada depois do prazo de retenção (padrão 90 dias; mínimo 30).

## 6. Alunos (exclusão)

Lista de alunos com busca **Buscar aluno**. Cada aluno tem **Excluir aluno**.

- Excluir apaga a ficha, a anamnese, a agenda, os atendimentos, os treinos feitos, as avaliações
  físicas, as fotos e os avisos do aluno.
- **Não tem como desfazer.** As cópias de segurança já feitas não mudam.
- Para confirmar, **digite o nome do aluno** exatamente como está no cadastro. O botão só libera depois
  que o nome bater.
- Se for só para tirar o aluno da agenda, a Rosa pode **inativar** o cadastro. Prefira isso.

## 7. Configurações

Abra por **Configurações do sistema** (logo abaixo das abas). São cinco abas.

| Aba | O que tem |
| --- | --- |
| **Minha senha** | Troca a sua senha de administrador. |
| **Celulares e sessões** | Lista os celulares conectados e as sessões ativas. Cada celular mostra o profissional que o usou por último (nome e papel), ou "sem vínculo". Você pode **desconectar um celular** (ele perde o acesso; as marcações que ainda não chegaram ao sistema, naquele celular, são descartadas, e o celular avisa isso) ou **encerrar uma sessão**. |
| **Backup** | Situação do backup, **Horário do backup diário** (padrão 03:00; a spec pede 05:00, decisão pendente) e o botão de backup manual. |
| **Alertas e logs** | **Avisar quando o disco tiver menos de (GB)** (padrão 1 GB), e os prazos de retenção da **auditoria** e dos **erros** (padrão 90 dias; mínimo 30). |
| **Sistema** | Só leitura: versão do app, **Versão do banco** (número da migração atual) e informações da instalação. |

Se um valor estiver fora do limite, o campo mostra o erro e nada é salvo.

## 8. Papéis de acesso

Cada usuário tem **um** papel. O papel decide o que a pessoa vê.

| Papel | Quem é | O que vê |
| --- | --- | --- |
| **Personal** | A Rosa | Visão geral, alunos, exercícios, treinos, agenda, frequência, evolução, avisos, configurações e atendimento no celular. |
| **Nutricionista** | Quando existir | Hoje, a tela dela mostra "portal em preparação". Ela só alcança as configurações da própria conta. |
| **Administrador** | Você | Só o painel `/admin`. Não vê os itens da Rosa. |

Para a nutricionista e o administrador, rotas da Rosa respondem "Seu acesso não permite esta ação"
(AUTH-306). Isso é esperado.

Como cada papel vê a área `/admin`:

- **Rosa, computador:** "Página não encontrada" (sem nenhuma pista da área).
- **Rosa, celular:** "Esta área é usada no computador".
- **Nutricionista:** a tela inicial é "portal em preparação".
- **Administrador:** o painel completo.

## 9. O que significa cada alerta

Os alertas aparecem na **Saúde do sistema**.

| Código | Mensagem que aparece | O que significa | O que fazer |
| --- | --- | --- | --- |
| **DISK-301** | "Pouco espaço no computador." ("Restam N MB.") | O disco da pasta de dados tem menos que o limite (padrão **1 GB**; ajustável em Alertas e logs). | Liberar espaço no servidor. Conferir o tamanho do banco e das fotos. Se for preciso, aumentar o disco. |
| **BKP-901** | "Faz mais de 26 horas que o último backup deu certo." | Nenhum backup deu certo nas últimas 26 horas. Só aparece depois da primeira execução; antes disso o cartão mostra "ainda não rodou". | Ver a seção 10. Rodar **Fazer backup agora** e conferir o resultado. |
| **BKP-901** | "O último backup foi interrompido antes de terminar." | O servidor reiniciou no meio de um backup. | Rodar **Fazer backup agora**. Se acontecer de novo, ver o registro do backup no servidor. |
| **BKP-101** | "Não deu para enviar o backup agora: a conexão com a hospedagem não funcionou." | Falha de rede ou de credencial ao enviar para o Cloudflare R2. | Testar a internet do servidor. Se as chaves do R2 mudaram, atualizar o `.env` (seção 10) e rodar um backup de teste. |
| **BKP-202** | "O backup ainda não está pronto para sair." | Falta a chave **pública** do backup (`BACKUP_CHAVE_PUBLICA_ARQUIVO`). | Configurar a chave pública. A chave privada continua só com você. |
| **BKP-201** | "Não deu para abrir este backup. Nada foi alterado." | Aparece na restauração: arquivo corrompido, de outra origem ou com chave errada. | Conferir o arquivo e a chave privada. Tentar outro backup. |

Quando o backup volta a dar certo, o alerta some sozinho.

Os alertas do painel **não criam avisos na central da Rosa**. A central da Rosa só mostra avisos da
rotina dela (conflitos, faltas e, quando existir, celular sem sincronizar).

## 10. Backup

**O que é salvo:** o banco inteiro (todo dia) e as fotos dos alunos (cada foto uma vez). As fotos
de exercícios e aparelhos ficam de fora.

**Quando:** todo dia, no horário da aba **Backup** (padrão 03:00). Se o servidor estava desligado na
hora, o backup roda quando ele voltar.

**Onde:** Cloudflare R2, em outro provedor, criptografado antes de sair do servidor. Os backups do
banco ficam **30 dias**.

**Configuração (no `.env` do servidor, nunca no repositório):**

| Variável | Conteúdo |
| --- | --- |
| `BACKUP_R2_ENDPOINT` | Endereço da API S3 do R2 (`https://<conta>.r2.cloudflarestorage.com`). |
| `BACKUP_R2_BUCKET` | Nome do bucket. |
| `BACKUP_R2_ACCESS_KEY_ID` e `BACKUP_R2_SECRET_ACCESS_KEY` | Chave de API do R2, **só de gravação**. |
| `BACKUP_CHAVE_PUBLICA_ARQUIVO` | Caminho do arquivo `.pem` com a chave **pública**. |

**Chave privada:** fica **só com você**, fora do servidor (gerenciador de senhas e cópia impressa).
Sem ela, os backups não abrem. Perdeu a privada, perdeu os backups.

**Restaurar um backup (no seu computador):**

1. Baixe o arquivo `banco/rosamaria-AAAA-MM-DDTHH-MM-SSZ.db.enc` pelo painel do Cloudflare R2, com a sua
   conta (a chave do servidor só grava). Escolha o mais recente antes do problema. O sistema não tem tela para isso.
2. Copie a chave privada do gerenciador de senhas para um arquivo temporário e rode, no projeto:

   ```
   node scripts/restaurar-backup.mjs <arquivo.enc> <chave-privada-temp.pem> <saida.db>
   ```

   Apague o arquivo temporário da chave logo depois.
3. A saída não pode existir. Se o arquivo não abrir, aparece o erro BKP-201 e nada é alterado.
4. Confirme com a Rosa o que se perde (tudo o que foi gravado depois da data do backup). Depois, o servidor
   para, o banco atual é guardado e o `.db` conferido entra no lugar. O passo a passo com os comandos está na
   seção 6.5 do `deploy/oracle/LEIA-ME-DEPLOY.md`, e a versão técnica em `guia-tecnico-e-operacao.md`, seção 9.4.
5. As fotos são restauradas a partir de `fotos-alunos/` no bucket (mesma seção 6.5).

**Cópias antes do deploy:** a pasta `backups-pre-deploy` no servidor guarda bancos **sem criptografia**
(dados de saúde, no mesmo disco). Isso ainda é decisão pendente sua (`docs/arquitetura/pendencias-de-decisao.md`, item 6).

**Teste de restauração:** o backup só vale depois de restaurado numa máquina limpa. Faça esse teste
antes da homologação e uma vez por mês.

## 11. Linha de comando (quando o painel não basta)

No servidor, como o usuário `rosa` (o app roda com ele). Substitua `<usuario>` pelo seu valor. A senha é pedida no terminal (não aparece na tela).
**Nunca escreva a senha em arquivo nem na linha de comando.**

```
cd /tmp && sudo -u rosa -H env DATA_DIR=/home/rosa/app/data /opt/node22/bin/node /home/rosa/app/current/scripts/manage-users.js list
cd /tmp && sudo -u rosa -H env DATA_DIR=/home/rosa/app/data /opt/node22/bin/node /home/rosa/app/current/scripts/manage-users.js passwd <usuario>
cd /tmp && sudo -u rosa -H env DATA_DIR=/home/rosa/app/data /opt/node22/bin/node /home/rosa/app/current/scripts/manage-users.js deactivate <usuario>
cd /tmp && sudo -u rosa -H env DATA_DIR=/home/rosa/app/data /opt/node22/bin/node /home/rosa/app/current/scripts/manage-users.js activate <usuario>
```

- `list` mostra usuários, papéis e se estão ativos.
- `passwd` troca a senha, encerra as sessões e obriga a troca no próximo acesso (a menos que se use `--keep`).
- `create` aceita `--role-code personal|nutritionist|superuser` (padrão: personal).

Use `set +o history` antes de digitar comandos com senha, para que ela não fique no histórico do shell, e `set -o history` depois. Comece sempre com `cd /tmp`: a pasta pessoal do `ubuntu` não é legível pelo `rosa`.
