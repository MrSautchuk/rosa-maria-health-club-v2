> **Documento histórico do Antigravity; a spec atual é `docs/spec/portal-nutricionista.md`.**
> Parte deste texto está desatualizada (RBAC, painel do superusuário, auditoria e papéis já foram feitos de outro jeito).
> Não use para decidir: consulte a spec atual.

# Portal da Nutricionista & Evolução Integrada — Rosa Maria Health Club

* **Author:** Allan
* **Status:** Proposed (papéis e rota pública revisados em 20–23/12/2026 conforme ADR-0012; pendências marcadas)
* **Date:** 2026-12-12

> **Revisão 20–23/12/2026:** os papéis são `personal` (Rosa), `nutritionist` (nutricionista) e `superuser`
> (Allan), conforme ADR-0012. Não há conta para o Léo nem papéis `trainer` / `studio_admin`. Menções ao SaaS
> multi-tenant saíram deste documento (o SaaS é projeto separado e pausado). Itens em aberto estão marcados
> com "[DECISÃO PENDENTE DO ALLAN]" e listados em `docs/handoff/pendencias-de-decisao.md`.

--------------------------------------------------------------------------------

## Overview

Este documento especifica o **Portal da Nutricionista** e a integração de exames da balança **InBody 120** (exportados pelo software desktop LookinBody 120) ao módulo de **Evolução** do sistema **Rosa Maria Health Club**, mantendo a arquitetura single-tenant atual, hospedada na nuvem (Oracle, HTTPS).

O papel de superusuário (`superuser`, reservado ao operador Allan) concentra a criação e gestão de usuários (impedindo a criação autônoma de contas pela personal), consulta de logs de auditoria e pontos críticos do sistema em um painel próprio. A personal trainer Rosa Maria (`personal`) opera a interface do estúdio dentro do modelo **single-tenant**. Ao autenticar na mesma tela de login, a nutricionista (`nutritionist`) entra em uma interface responsiva própria, com acesso somente leitura aos dados de identificação básica e a **todos os dados de saúde** dos alunos (avaliações nutricionais/InBody, medidas manuais da Evolução, anamnese/PAR-Q e restrições físicas), sem acesso a prescrições de treino, cargas, agenda de treinos da Rosa, configurações operacionais do estúdio ou painel superuser.

Para evitar coleta desnecessária de documentos civis sob a LGPD, a conferência de identidade do aluno dispensa CPF e passa a utilizar um **código interno imutável** (`RM-XXXX`) gerado no cadastro, combinado com nome completo, telefone e data de nascimento. *[DECISÃO PENDENTE DO ALLAN: manter o prefixo `RM-` ou trocá-lo (ex.: `AL-`), já que `RM-` é o mesmo prefixo do antigo código de acesso.]* O agendamento nutricional opera em cinco estados com notificações internas cruzadas no painel e atalho opcional gratuito para WhatsApp (`wa.me`, sem API paga). O envio de planilhas CSV/XLSX (e eventuais outras avaliações da nutricionista) ocorre diretamente no perfil de qualquer aluno ativo sem exigir agendamento prévio, com descarte imediato do arquivo binário após a extração em memória e aprovação explícita pela Rosa antes da publicação na Evolução e do reinício do lembrete periódico de 60 dias — incluindo a opção de **desfazer reprovação** caso a Rosa rejeite um envio por engano.

## The Problem

Hoje as avaliações de bioimpedância feitas pela nutricionista parceira na InBody 120 ficam isoladas no software **LookinBody 120** no computador dela, enquanto o histórico de evolução física do estúdio vive no banco SQLite da Rosa na VPS Oracle. Esse descompasso gera quatro problemas concretos:

1. **Histórico fragmentado:** a Rosa não enxerga a composição corporal completa da InBody na linha do tempo de Evolução ao lado das medidas manuais e dos treinos do aluno, e o exame nutricional não renova o lembrete periódico de avaliação física (60 dias).
2. **Custo e fragilidade de integrações automáticas:** a API oficial do LookinBody Web custa cerca de R\$ 140/mês, enquanto agentes locais no Windows da nutricionista ou sincronizações via Google Drive/OneDrive exigem instalação externa, manutenção de credenciais OAuth e tratamento de bloqueios por antivírus.
3. **Ausência de isolamento por perfil no código atual:** a coluna `users.role` hoje armazena apenas texto livre de exibição (`'Personal Trainer'`) e o middleware de autenticação (`requireAuth`) não separa rotas administrativas/destrutivas de acessos restritos, além de o frontend acoplar qualquer login ao `/api/settings` e à trava mobile da personal trainer.
4. **Risco clínico e LGPD na importação manual:** sem pré-visualização comparativa, seleção restrita e trava de aprovação, subir um arquivo errado contamina o histórico de saúde de outro aluno; além disso, guardar arquivos brutos CSV/XLSX ou exigir CPF sem necessidade aumenta o risco regulatório perante a LGPD (onde o estúdio atua como Controlador dos dados de seus alunos).

## Goals

* **Isolamento de acesso por perfil (RBAC deny-by-default) e Painel Superuser:** separar estritamente os papéis `superuser` (operador técnico / Allan — único autorizado a criar/editar/desativar usuários, resetar senhas, consultar auditoria completa e operar pontos críticos como `/demo/*` e parâmetros de código), `personal` (Rosa) para a operação do estúdio, e `nutritionist`, garantindo resposta HTTP `403` para tentativas fora do escopo (inclusive criação de usuários pela Rosa) e mantendo o modelo de papéis (ADR-0012).
* **Identificação segura sem CPF:** gerar código interno único e imutável para 100% dos alunos (novos e existentes via migração retroativa) e adicionar data de nascimento opcional para legados, exibindo Nome, Código interno, Telefone e Data de nascimento para conferência visual antes do envio de exames.
* **Portal responsivo da nutricionista (desktop e celular):** permitir busca por nome, código interno ou telefone, visualização somente leitura de todos os dados de saúde do aluno (avaliações nutricionais/InBody, medidas manuais, anamnese/PAR-Q e restrições) e selos de ciclo de atendimento (`Pendente de aprovação`, `Atendido em DD/MM` e `Reavaliação vencida` — sem exibir selo `"Sem InBody"`).
* **Agendamento nutricional em 5 estados:** coordenar solicitações e confirmações entre Rosa e nutricionista (`solicitado`, `proposto`, `confirmado`, `concluido`, `cancelado`) com suporte a recusa/devolução de horário, cancelamento com motivo, notificações internas no painel e botão opcional gratuito de 1 clique **"Avisar no WhatsApp"** (`wa.me`, sem API paga).
* **Upload livre de travas de agenda e sem retenção de arquivo bruto:** liberar envio de CSV/XLSX (e lançamento de avaliações pela nutricionista fora da balança) no perfil de qualquer aluno ativo com dupla confirmação (Nome + Código interno), conferência cruzada com metadados extraídos do arquivo, tradução configurável de colunas, bloqueio de planilhas com múltiplos alunos sem seleção explícita, cálculo de SHA-256 para evitar duplicidade e descarte imediato do arquivo binário em memória.
* **Portão de aprovação pela Rosa, reversão de reprova e integração limpa na Evolução:** reter todo envio em `pending_review` com aviso na Visão Geral; oferecer **aprovação**, **reprovação com motivo** e ação **Desfazer reprovação** (retornando um envio rejeitado por engano para `pending_review` sem exigir novo upload da nutricionista). Após aprovação da Rosa, consolidar peso, % de gordura e massa muscular nos gráficos principais da Evolução **sem exibir selo visual `InBody` / `Manual`** (permitindo avaliações de qualquer origem da nutricionista), manter detalhes extensos de bioimpedância em seção própria sem poluir o formulário manual da Rosa, atualizar a tag do aluno e reiniciar o ciclo automático de 60 dias do lembrete periódico (tratando inclusive alunos em modo `custom`).
* **Trilha de auditoria LGPD:** registrar ações críticas (logins, falhas, gestão de usuários no Painel Superuser, acessos a dados de saúde pela nutricionista, envio/aprovação/rejeição/reversão de exames e mudanças de agendamento) em tabela dedicada de auditoria.

## Non-Goals

* **Arquitetura multi-tenant no banco nesta versão:** não serão adicionadas colunas `tenant_id` nem isolamento multi-cliente no SQLite atual; o RBAC (`role`) atende os três papéis (`personal`, `nutritionist`, `superuser`) dentro do mesmo estúdio, permanecendo single-tenant.
* **Autogestão de criação de usuários pela Rosa:** a criação, ativação e desativação de contas ficam restritas ao Painel Superuser do operador (`superuser`).
* **Integração com API paga do LookinBody Web, agente Windows, Drive/OneDrive ou API paga do WhatsApp:** o sistema não utiliza API paga de mensageria (apenas atalho opcional gratuito `wa.me` no navegador) e todo envio de planilha ocorre via portal web.
* **Selo visual `InBody` nos gráficos da Evolução:** os gráficos consolidam medições sem tag fixa `InBody` / `Manual` para comportar também outras avaliações realizadas pela nutricionista.
* **Exportação de agenda em arquivo JSON:** substituída integralmente pelo fluxo interno de agendamento em 5 estados.
* **Notificações em tempo real via WebSocket, SSE ou API paga do WhatsApp:** notificações operam por consulta leve no painel e atalho gratuito `wa.me`.
* **Editor de mapeamento de colunas na interface do usuário:** o mapa de sinônimos dos cabeçalhos do LookinBody 120 é mantido versionado pela engenharia; na tela aparecem apenas os dados traduzidos e eventuais colunas ignoradas para transparência.
* **Armazenamento permanente de arquivos CSV/XLSX em disco:** nenhum arquivo bruto de exame fica salvo em `/uploads` ou pasta pública. O laudo entra no banco, sem arquivo.
* **Geração de diagnósticos médicos ou classificações próprias pelo sistema:** índices como IMC ou Escore InBody são exibidos estritamente como valores brutos lidos da balança.

## Open Questions

* **Calibração exata do layout real do LookinBody 120:** o cabeçalho exato das colunas (idioma português ou inglês, codificação UTF-16 LE / Latin-1 / UTF-8, delimitador `;`, `\t` ou `,`, presença de unidades junto ao valor como `"72,4 kg"` e cabeçalhos repetidos para segmentos esquerdo/direito) depende de **1 planilha CSV e 1 XLSX de exemplo** (com dados fictícios) exportadas da balança da nutricionista parceira. *[DECISÃO PENDENTE DO ALLAN: confirmar a planilha enviada e as colunas usadas.]* O desenho técnico separa um adaptador de tradução configurável para fechar esse mapa antes da codificação do parser sem impactar banco, RBAC, fluxo de aprovação ou interface.

## Critical User Journeys (CUJs)

### CUJ 1: Painel Superuser e autenticação por perfil

* **Given:** A base de alunos já possui códigos internos `RM-XXXX` atribuídos e o operador (`superuser`) acessa a mesma tela de login.
* **When:** O operador autentica como `superuser`, abre o **Painel Superuser** (invisível para Rosa e nutricionista) e cria as contas do estúdio (`personal` para a Rosa e `nutritionist` para a nutricionista) com senha provisória (ADR-0012); em seguida, cada usuário entra pela mesma tela de login pelo computador ou celular. *[Tamanho mínimo da senha a unificar com o painel: ver regras de senha.]*
* **Then:** O sistema autentica e direciona cada perfil para sua interface (`SuperuserApp`, `StudioApp` ou `NutritionistApp`), registra o evento em auditoria, oculta a criação de usuários das configurações da Rosa e bloqueia com HTTP `403` qualquer requisição fora da matriz de permissões do papel logado.

### CUJ 2: Fluxo de agendamento nutricional em 5 estados

* **Given:** Um aluno ativo precisa passar por avaliação nutricional e possui horários preferenciais informados à Rosa.
* **When:**
  1. A Rosa abre um pedido nutricional (`solicitado`) informando a janela de preferência (ex.: *"sexta-feira após 15:00"*) e notifica a nutricionista.
  2. A nutricionista visualiza a pendência no portal e propõe data e hora exata (`proposto`, ex.: `18/12/2026 14:25`), gerando notificação para a Rosa.
  3. Caso o aluno não possa no horário, a Rosa clica em **"Pedir outro horário"** informando o motivo, retornando o pedido para `solicitado`; caso o aluno aceite, a Rosa confirma (`confirmado`) e pode acionar **"Avisar no WhatsApp"** (`wa.me`) para notificar a nutricionista, ou qualquer uma das duas pode cancelar (`cancelado`) registrando justificativa.
* **Then:** Cada transição persiste histórico e notificação para a parte oposta, e o card do aluno na lista da nutricionista passa a exibir o último atendimento e o próximo agendamento confirmado.

### CUJ 3: Conferência do aluno e envio de planilha InBody 120

* **Given:** A nutricionista realizou o exame na InBody 120 (com ou sem agendamento `confirmado` prévio) e exportou o CSV/XLSX no LookinBody 120.
* **When:** A nutricionista pesquisa o aluno por nome, código interno (`RM-XXXX`) ou telefone, abre o card com os dados de saúde em modo somente leitura, seleciona o arquivo CSV/XLSX, visualiza lado a lado os dados cadastrais do perfil (Nome, Código interno, Telefone e Data de nascimento — com aviso caso a data de nascimento ainda não esteja preenchida em aluno legado) contra os metadados lidos do arquivo, executa a dupla confirmação explícita (Nome + Código interno) e envia.
* **Then:** O sistema valida o formato e tamanho do arquivo, bloqueia arquivos contendo múltiplos alunos sem seleção explícita de uma única linha ou arquivos já aprovados (via SHA-256 / assinatura exame+data+hora), descarta o arquivo binário após extração em memória, grava os dados estruturados em fila de revisão com status `pending_review`, exibe a tag `Pendente de aprovação` no aluno e dispara alerta na Visão Geral da Rosa.

### CUJ 4: Aprovação, rejeição ou reversão de reprova pela Rosa e atualização da Evolução

* **Given:** Há uma avaliação nutricional enviada em estado `pending_review` sinalizada na Visão Geral da Rosa.
* **When:** A Rosa abre a revisão do exame, confere os valores traduzidos (incluindo eventuais colunas ignoradas) e escolhe entre **Aprovar** ou **Reprovar** informando o motivo; caso perceba depois que reprovou por engano ou sem considerar alguma informação, aciona **"Desfazer reprovação"** no registro rejeitado.
* **Then:**
  * Se **aprovada**, a avaliação é publicada nos gráficos principais da Evolução do aluno (sem selo fixo `InBody`/`Manual`, com eventual bloco detalhado de bioimpedância/segmentar em seção própria quando presente no envio), o agendamento `confirmado` aberto mais recente (se houver) passa para `concluido`, o selo do aluno muda para `Atendido em DD/MM` e o lembrete periódico de avaliação física reinicia o ciclo padrão de 60 dias (inclusive convertendo lembrete `custom` se aplicável);
  * Se **reprovada**, o registro permanece no histórico de submissões como `rejected` com o motivo visível para a nutricionista, sem alterar os gráficos da Evolução nem o lembrete de 60 dias;
  * Se **desfeita a reprovação**, o registro retorna para `pending_review` (com alerta prévio caso já exista envio mais recente e trilha registrada em `audit_logs`), permitindo à Rosa aprová-lo diretamente sem obrigar a nutricionista a refazer o upload.

### CUJ 5: Auditoria LGPD e revogação de acesso no Painel Superuser

* **Given:** Dados pessoais (identificação) e sensíveis de saúde (avaliações nutricionais/InBody, medidas manuais, anamnese e restrições) são consultados e alterados pelos perfis do estúdio.
* **When:** A nutricionista consulta a ficha de saúde de um aluno, ou o operador (`superuser`) desativa uma conta no Painel Superuser, ou a Rosa inativa/anonimiza os dados de um aluno sob solicitação.
* **Then:** O acesso de leitura/escrita fica registrado em `audit_logs` com usuário, papel, timestamp e ação; ao desativar uma conta no Painel Superuser, suas sessões ativas são revogadas imediatamente sem apagar o histórico de avaliações já aprovadas no perfil dos alunos.

## Technical Plan (Architecture)

A arquitetura estende a base atual (**Node.js + Express + `node:sqlite` + React/Vite**, single-tenant) preservando 100% do comportamento de atendimento e treino da Rosa Maria e isolando o domínio da nutricionista em fronteiras explícitas de autorização, dados e interface.

```text
+-------------------------------------------------------------------------+
| Frontend SPA (src/App.jsx -> AuthGate)                                  |
|   role === 'superuser'           -> SuperuserApp (usuários, logs, ops)  |
|   role === 'personal'            -> StudioApp (SettingsProvider + shell)|
|   role === 'nutritionist'        -> NutritionistApp (responsivo)        |
+------------------------------------+------------------------------------+
                                     | Cookie HttpOnly (HTTPS / Caddy)
                                     v
+-------------------------------------------------------------------------+
| Express API (/api — server/app.js)                                      |
|  1. Rotas públicas (/health, /auth/*, /public/anamnesis/:token)         |
|     [DECISÃO PENDENTE DO ALLAN: a rota pública de anamnese; ver pendências]|
|  2. Auth Guard (requireAuth) + Rotas comuns autenticadas                |
|  3. nutritionRouter (requireRole('nutritionist', 'personal', ...))      |
|  4. studioRouter    (requireRole('personal', 'superuser'))              |
|  5. superuserRouter (requireRole('superuser') — usuários, logs, demo)   |
+------+-----------------------------+----------------------------+-------+
       |                             |                            |
       v                             v                            v
+--------------+           +--------------------+       +-----------------+
| audit_logs   |           | nutrition_appts    |       | inbody_uploads  |
| & notifications          | (5 estados)        |       | (staging JSON   |
+--------------+           +--------------------+       |  + SHA-256)     |
                                                        +--------+--------+
                                                                 | Aprovação / Reversão
                                                                 v
                                                        +-----------------+
                                                        | assessments     |
                                                        | + Evolução      |
                                                        | + Lembrete 60d  |
                                                        +-----------------+
```

### 1. Migrações Versionadas e Evolução do Schema (`server/db.js`)

O sistema hoje executa apenas `CREATE TABLE IF NOT EXISTS` sem versionamento. Como o banco SQLite na VPS Oracle já está inicializado, `openDb()` passa a executar um runner transacional guiado por `PRAGMA user_version`:

* **Migração de `users` e papéis RBAC (single-tenant):** converte `role` de texto livre (`'Personal Trainer'`) para enum `CHECK (role IN ('superuser', 'personal', 'nutritionist'))`, mapeando a conta `'Personal Trainer'` existente da Rosa para `'personal'`, e preserva o rótulo de exibição em `display_role`.
* **Identificação sem CPF em `students`:** adiciona `internal_code TEXT UNIQUE NOT NULL` e `birth_date TEXT NOT NULL DEFAULT ''`. Para alunos existentes na migração, faz *backfill* usando o contador monotônico em `settings` (`student_code_seq`) combinado com o prefixo configurável `student_code_prefix` (padrão `'RM'`, formato `RM-0001`), nunca reutilizando códigos após remoção/inativação (ids nunca reaproveitados). O campo `internal_code` é imutável via API.
* **Evolução em `assessments`:** adiciona `source TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'nutritionist', 'inbody'))` e `inbody_upload_id INTEGER REFERENCES inbody_uploads(id)` para rastrear internamente a integridade de origem, sem exibir selo diferenciador nos gráficos principais da Evolução.
* **Novas tabelas:**
  * `inbody_uploads`: staging de envios nutricionais (`id`, `student_id`, `uploaded_by`, `reviewed_by`, `status` em `pending_review | approved | rejected`, `reverted_from_rejected_at`, `reverted_by`, `exam_date`, `exam_time`, `file_name`, `file_sha256`, `file_meta_json`, `parsed_metrics_json`, `unmapped_columns_json`, `double_confirm_name`, `double_confirm_code`, `rejection_reason`, `created_at`, `reviewed_at`).
  * `nutrition_appointments`: agenda nutricional (`id`, `student_id`, `status` em `solicitado | proposto | confirmado | concluido | cancelado`, `preferred_window`, `scheduled_date`, `scheduled_time`, `notes`, `return_reason`, `cancel_reason`, `requested_by`, `proposed_by`, `confirmed_by`, `cancelled_by`, `closed_by_upload_id`, `created_at`, `updated_at`).
  * `notifications`: fila interna de notificações direcionadas por papel/usuário (`id`, `target_role`, `target_user_id`, `kind`, `title`, `body`, `entity_type`, `entity_id`, `read_at`, `created_at`).
  * `audit_logs`: trilha LGPD imutável (`id`, `actor_user_id`, `actor_role`, `action`, `target_type`, `target_id`, `details_json`, `ip`, `created_at`). O endereço de origem (IP) aparece só no detalhe do registro, não na lista.
* **Limpeza completa (`wipe(db)`):** atualiza a ordem de remoção em `wipe(db)` e `clearAll` respeitando todas as novas chaves estrangeiras (sem apagar a conta `superuser`).

### 2. RBAC *Deny-by-Default* e Painel Superuser (`server/app.js`, `server/middleware/require-auth.js`, `server/services/auth.js`)

O router `/api` em `server/app.js` deixa de aplicar apenas `requireAuth(db)` indistintamente e passa a exigir papel explícito:

* **Rotas públicas:** `/api/health`, `/api/auth/*` e `/api/public/anamnesis/:token`. *[DECISÃO PENDENTE DO ALLAN: manter a rota pública de anamnese (sem login, com dado de saúde) ou exigir login da nutricionista.]*
* **Rotas comuns autenticadas:** `/api/auth/change-password` (troca da própria senha), listagem/marcação de leitura das próprias notificações (`/api/notifications`) e ações da agenda nutricional permitidas conforme o papel do usuário autenticado.
* **Sub-router da nutricionista (`nutritionRouter` — `requireRole('nutritionist', 'personal', 'superuser')`):**
  * Listagem e busca de alunos por `name`, `internal_code` ou `phone` com DTOs mínimos (sem `students.notes` administrativas de treino, `schedules` de treino ou execuções) + tag calculada de ciclo (`Pendente de aprovação`, `Atendido em DD/MM`, `Reavaliação vencida` — omitida quando sem histórico).
  * Leitura **somente leitura** de todos os dados de saúde do aluno: histórico de `assessments`, histórico completo de `inbody_uploads`, `anamnesis` / PAR-Q e `student_restrictions` (cada consulta de ficha de saúde registra evento em `audit_logs`).
  * Submissão de planilha CSV/XLSX (ou avaliação nutricional manual dentro do mesmo fluxo de revisão) por aluno e consulta ao status de envios/rejeições.
* **Sub-router do estúdio (`studioRouter` — `requireRole('personal', 'superuser')`):** engloba as rotas operacionais do estúdio (`settings` de rotina, `dashboard`, cadastro/edição de alunos incluindo `birth_date`, `exercises`, `blocks`, `schedules`, `appointments`, `anamnesis-schema`, `restrictions`, `assessments` manuais) e a fila de revisão de envios da nutricionista (`pending_review` → aprovar, rejeitar com motivo, e **desfazer reprovação** retornando de `rejected` para `pending_review`). **Não** inclui criação/desativação de contas nem `/api/demo/*`.
* **Sub-router exclusivo do operador (`superuserRouter` — `requireRole('superuser')`):** concentra exclusivamente gestão de contas (`GET/POST /api/users`, alteração de senha de terceiros, ativação/desativação impedindo autodesativação do superuser), consulta a `audit_logs`, ajustes críticos (`student_code_prefix`, parâmetros sensíveis) e rotas de manutenção/reset (`/api/demo/reset`, `/api/demo/clear`).
* **Política de senhas e auditoria:** exige mínimo de 8 caracteres para novas senhas *[a unificar com a política do painel: senha provisória de 16 caracteres; ver `docs/spec/painel-administrativo.md`]* e grava em `audit_logs` logins bem-sucedidos, falhas de login, criação/revogação de contas, reversões de reprovação e transições críticas. Ao desativar um usuário, todas as sessões ativas em `sessions` recebem `revoked_at` imediato.

### 3. Pipeline de Upload InBody 120, Tradução e Aprovação

```text
Arquivo CSV/XLSX (em memória, <= 5 MB)
  -> Parser tolerante (UTF-16 LE / Latin-1 / UTF-8; ';', '\t', ','; sanitiza '=' '+' '-' '@')
  -> Verificação de linhas (se > 1 paciente, exige escolha explícita de 1 linha ou bloqueia)
  -> Tradução por mapa versionado de sinônimos -> JSON canônico + lista de colunas ignoradas
  -> Comparação visual no modal: Perfil do Aluno vs. Metadados do Arquivo + Dupla Confirmação
  -> Checagem de duplicidade (SHA-256 ou mesmo aluno + data + hora já aprovado)
  -> Gravação em inbody_uploads (status = 'pending_review'); binário descartado em memória
  -> Alerta na Visão Geral da Rosa -> Aprovação ou Rejeição com motivo
```

* **Segurança de parser sem SheetJS vulnerável:** utiliza biblioteca auditada para XLSX (`exceljs` ou `read-excel-file`) e parser CSV em memória em rota dedicada com limite próprio de 5 MB, neutralizando Formula Injection antes de persistir ou exibir valores textuais.
* **Isolamento da Evolução (`assessments` vs `inbody_uploads`):** apenas na aprovação da Rosa o serviço cria (em transação única) um registro em `assessments` (`source = 'inbody'` ou `'nutritionist'`, com `inbody_upload_id`), gravando em `assessment_values` somente as métricas canônicas compartilhadas (`Peso`, `% Gordura`, `Massa Muscular Esquelética`) para aparecerem consolidadas nos gráficos principais da Evolução **sem exibir selo `InBody`/`Manual`**. Campos específicos de bioimpedância (água corporal, proteínas, minerais, gordura visceral, TMB, IMC e Escore brutos, análise segmentar de 5 regiões e impedâncias 20/100 kHz), quando presentes no envio, são lidos do `parsed_metrics_json` em seção própria na Evolução e no card do aluno, preservando o formulário manual da Rosa livre de poluição.
* **Desfazer reprovação:** quando um envio estiver em `rejected`, a Rosa pode acionar **"Desfazer reprovação"**, retornando o registro para `pending_review` (com alerta de confirmação caso já exista envio mais recente da nutricionista para o mesmo exame) e gravando o evento em `audit_logs`, evitando retrabalho por rejeição acidental.
* **Bloqueio de edição manual sobre envio aprovado:** avaliações originadas de envios da nutricionista não são editáveis pelo formulário manual da Rosa (correções seguem o fluxo de revisão).
* **Renovação do lembrete de 60 dias:** ao aprovar um exame InBody, `assessments.date` passa a ser considerada em `MAX(date)`; se o aluno estiver com `assessment_reminder.mode === 'custom'`, o fluxo de aprovação oferece opção marcada por padrão para retornar para `{ mode: 'auto', date: '' }` (reiniciando o ciclo de 60 dias). Caso exista agendamento nutricional `confirmado` para o aluno, a aprovação fecha-o para `concluido`.

### 4. Agenda Nutricional em 5 Estados e Notificações

```text
[solicitado] --(Nutri informa data/hora)--> [proposto] --(Rosa confirma)--> [confirmado] --(InBody aprovado / concluir)--> [concluido]
     ^                                          |                              |
     +----(Rosa: "Pedir outro horário" + motivo)+                              |
                                                                               v
  (Qualquer etapa aberta: Rosa ou Nutri cancelam com motivo) ------------> [cancelado]
```

* Cada transição gera uma entrada em `notifications` para a parte oposta (`personal` ou `nutritionist`) e registra auditoria em `audit_logs`.
* O painel consulta notificações ao abrir/focar a aba ou navegar (polling leve, sem WebSocket) e exibe badge no menu. Ações de solicitação, proposta e confirmação oferecem um botão de 1 clique **"Avisar no WhatsApp"** abrindo `https://wa.me/...` com texto pré-preenchido (reaproveitando o padrão de `shared/domain/evolution.js`).

### 5. Ramificação de Interface no Frontend (`src/App.jsx`)

* Logo após `AuthGate`, a aplicação separa a árvore de rotas por `user.role`:
  * **`SuperuserApp` (`role === 'superuser'`):** painel exclusivo do operador (Allan) para gerenciar usuários (`personal`, `nutritionist`), redefinir senhas, ativar/desativar contas, consultar `audit_logs` e acionar controles críticos de manutenção/demonstração.
  * **`StudioApp` (`role === 'personal'`):** mantém `SettingsProvider`, regra atual de redirecionamento mobile para `/atendimento` e rotas desktop existentes (sem interface de criação/gestão de usuários), adicionando: campo de `birth_date` e exibição do `internal_code` (`RM-XXXX`) no cadastro/detalhe do aluno, fila de revisão de envios da nutricionista (com **Aprovar**, **Reprovar** e **Desfazer reprovação**) e pedidos da agenda nutricional com acesso pela `Dashboard` (`Visão Geral`) e perfil do aluno, além da visualização consolidada (gráficos principais sem selo `InBody` + seção detalhada de bioimpedância quando existir) na `AssessmentsPanel` e `EvolutionPage`.
  * **`NutritionistApp` (`role === 'nutritionist'`):** shell responsivo próprio para desktop e celular (não consome `/api/settings` nem redireciona para `/atendimento`), trazendo visão geral de agendamentos/notificações, lista pesquisável de alunos (`name`, `internal_code`, `phone`) com selos de ciclo, card de saúde somente leitura (identificação, histórico de consultas, anamnese/PAR-Q, restrições, medidas manuais e avaliações nutricionais) e fluxo guiado de envio CSV/XLSX (ou avaliação nutricional manual) com comparação lado a lado e dupla confirmação.

## Alternatives Considered

Todas as alternativas avaliadas durante o levantamento estão documentadas abaixo com seus prós, contras e justificativa de descarte a partir das decisões do autor no `concepts_brief.md`.

### Alternative A: API oficial do LookinBody Web (~R\$ 140/mês)

*   **Pros**: Sincronização automática direta da nuvem da InBody sem upload manual pela nutricionista e com contrato estável de campos.
*   **Cons**: Custo recorrente mensal elevado para a operação enxuta do estúdio e dependência de homologação comercial/credenciais de terceiros por cliente.
*   **Reason for Rejection**: Rejected by author: custo recorrente mensal incompatível com a restrição de custo mínimo do estúdio.

### Alternative B: Agente local Windows vigiando pasta de exportação automática

*   **Pros**: Mantém custo zero de API e dispensa upload manual após configurar a exportação automática do LookinBody 120.
*   **Cons**: Exige instalar e manter um executável/serviço em segundo plano no computador da nutricionista, além de gerar atrito com antivírus, permissões do Windows e falhas silenciosas se o processo parar.
*   **Reason for Rejection**: Rejected by author: adiciona complexidade operacional, instalação e manutenção contínua no computador da nutricionista.

### Alternative C: Pasta sincronizada no Google Drive ou OneDrive

*   **Pros**: Evita desenvolver e instalar um agente local específico no Windows.
*   **Cons**: Obriga criar e vincular contas de nuvem entre estúdio e nutricionista, gerenciar tokens OAuth no servidor Oracle e lidar com risco de revogação ou atraso de sincronização.
*   **Reason for Rejection**: Rejected by author: exige gerenciar contas externas e credenciais OAuth de terceiros sem ganho suficiente frente ao envio direto pelo portal.

### Alternative D: Página pública separada com link e token secreto (sem login)

*   **Pros**: Dispensa criação de tabela/fluxo de RBAC completo para um segundo perfil caso o escopo fosse apenas uma tela isolada de dropbox.
*   **Cons**: Exige guardar link secreto (que pode vazar se compartilhado), cria uma experiência desconectada para a Rosa e impede consultas ao card do aluno e coordenação de agendamentos nutricionais.
*   **Reason for Rejection**: Rejected by author: maior atrito operacional para Rosa e nutricionista em comparação ao login unificado por perfil.

### Alternative E: Exportação da agenda da Rosa em JSON para o sistema da nutricionista

*   **Pros**: Evitaria construir uma máquina de estados de agendamento dentro do sistema do estúdio.
*   **Cons**: Obriga a nutricionista a importar arquivos manualmente no software dela, não resolve confirmação/devolução de horário entre as duas e expõe dados pessoais dos alunos em arquivos soltos fora da aplicação.
*   **Reason for Rejection**: Rejected by author: tornada obsoleta pelo fluxo interno de solicitação → proposta → confirmação e descartada para reduzir exposição de dados pessoais sob a LGPD.

### Alternative F: CPF obrigatório como identificador principal do aluno

*   **Pros**: Chave única nacional de identificação que reduz risco de homônimos na conferência manual.
*   **Cons**: Aumenta a carga regulatória e a responsabilidade sob a LGPD (coleta de documento civil que pode não ser necessária para um estúdio de treinamento físico) caso a controladora prefira não armazenar CPF.
*   **Reason for Rejection**: Rejected by author: substituído por código interno único (`RM-XXXX`) + conferência visual por nome, telefone e data de nascimento para minimização de dados na LGPD.

### Alternative G: Banco multi-tenant compartilhado já nesta versão

*   **Pros**: Anteciparia o isolamento lógico por `tenant_id` em uma única instância e banco para vários estúdios.
*   **Cons**: Exigiria refatorar todas as queries, serviços e suíte de testes existentes em `server/` neste ciclo, multiplicando o risco de regressão para o estúdio já em produção na VPS Oracle.
*   **Reason for Rejection**: Rejected by author: manter o sistema single-tenant nesta versão.

### Alternative H: Criação de usuários pela própria Rosa (em Configurações) ou via script CLI no servidor

*   **Pros**: Liberar criação na tela da Rosa evita dependência de terceiros; usar apenas CLI no servidor dispensa tela web adicional de administração.
*   **Cons**: Deixar na mão da Rosa reduz controle técnico do operador sobre contas ativas e manutenção da parceria; depender apenas de CLI obriga acesso SSH à VPS Oracle para cada troca de senha ou novo acesso.
*   **Reason for Rejection**: Rejected by author: adotado o Painel Superuser exclusivo do operador (`superuser`) para manter criação/controle de contas e pontos críticos sob gestão do operador pelo navegador.

--------------------------------------------------------------------------------

## Non-Functional Requirements

*   **Segurança, RBAC e LGPD:**
    *   *Controlador e Operador:* o estúdio responde como Controlador dos dados pessoais e sensíveis de saúde dos seus alunos; o responsável técnico pelo sistema (Allan) responde pelos controles técnicos de acesso, auditoria, retenção mínima e comunicação de incidentes.
    *   *Autorização deny-by-default:* todas as rotas privadas passam por verificação explícita de `role` (`superuser`, `personal`, `nutritionist`), retornando HTTP `403` fora do escopo autorizado e revogando sessões no mesmo instante em desativação de conta ou troca de senha.
    *   *Minimização e retenção de arquivo:* nenhum arquivo bruto CSV/XLSX é salvo em disco ou servido em `/uploads`; o parser roda em memória (limite de 5 MB na rota dedicada), neutraliza Formula Injection (`=`, `+`, `-`, `@`) em células textuais e armazena apenas os dados estruturados normalizados e o hash SHA-256.
    *   *Senhas e auditoria:* mínimo de 8 caracteres para novas senhas criadas ou alteradas no sistema *[a unificar, ver seção 2]*; eventos críticos (login, falha, gestão de contas, consulta de saúde pela nutricionista, envio/aprovação/reprovação/reversão de exames e mudanças de agendamento) gravados em `audit_logs`.
*   **Desempenho e Compatibilidade de Interface:**
    *   *Responsividade:* `NutritionistApp` opera sem rolagem horizontal a partir de `320 px` até desktop, respeitando a identidade visual Obsidian & Ouro e os contrastes WCAG 2.2 AA (`4,5:1` texto, `3:1` foco).
    *   *Polling leve:* atualização de notificações internas feita ao montar, navegar ou focar a janela/aba, sem conexões persistentes WebSocket/SSE.
*   **Migração e Rollback (Banco em Produção na Oracle):**
    *   Todas as alterações estruturais rodam em transações versionadas via `PRAGMA user_version` no boot (`openDb()`), garantindo compatibilidade com dados existentes via backfill idempotente de `internal_code` e conversão segura de `'Personal Trainer'` para `'personal'`.
    *   Antes da aplicação da migração em produção na Oracle, gera-se cópia do arquivo SQLite (`sqlite3 .backup` ou cópia com o serviço parado) para rollback imediato caso necessário.

--------------------------------------------------------------------------------

### Additional Resources

*   Estudo de código e rotas existentes em `server/db.js`, `server/app.js`, `server/services/auth.js`, `server/services/assessments.js`, `server/services/dashboard.js`, `shared/domain/evolution.js`, `src/App.jsx`, `src/features/evolution/AssessmentsPanel.jsx` e `src/features/settings/SettingsPage.jsx`.
*   Especificação base existente em `docs/spec/requisitos-funcionais.md`, `docs/spec/regras-de-negocio.md`, `docs/spec/requisitos-nao-funcionais.md` e `docs/spec/ameacas-e-dados-sensiveis.md`.
*   Síntese de brainstorm em concepts_brief.md (síntese de brainstorm da sessão).

### Future Improvements

*   **Portal do Aluno:** reaproveitar o mesmo modelo RBAC para dar acesso ao aluno aos próprios treinos, evolução e consultas nutricionais. Fora desta versão (não há papel de aluno em ADR-0012).
*   **Calibração automática estendida do parser:** adicionar novos sinônimos ou perfis de exportação caso novas versões do LookinBody ou outros equipamentos sejam incorporados.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

Os itens abaixo formam o plano único de implementação e atualização documental. A codificação do parser InBody 120 e dos testes de regressão de cabeçalhos fica condicionada à calibração com 1 CSV e 1 XLSX fictícios de amostra do LookinBody 120.

### Target Files to Create/Modify

#### 1. `package.json` (Modify)
*   **Type / Scope**: Build & Dependencies Configuration
*   **Proposed Changes**: Adicionar biblioteca auditada para leitura de planilhas `.xlsx` em memória (`exceljs` ou `read-excel-file`, evitando `xlsx`/SheetJS legado) e manter os scripts existentes (`npm test`, `npm run build`, `npm run users`).

#### 2. `shared/domain/roles.js` (Create)
*   **Type / Scope**: Shared Domain Constants & RBAC Helpers
*   **Proposed Changes**: Definir enum canônico de papéis (`ROLES = ['superuser', 'personal', 'nutritionist']`), rótulos de exibição em português, mapeamento de papel legado (`'Personal Trainer' -> 'personal'`) e helpers puros `hasRole(user, allowedRoles)` compartilhados por backend e frontend.

#### 3. `shared/domain/evolution.js` (Modify)
*   **Type / Scope**: Shared Domain Logic
*   **Proposed Changes**: Estender tipos de origem aceitos no histórico sem exibir rótulo visual diferenciador (`InBody`/`Manual`) nos gráficos; ajustar helpers de resumo/lembrete periódico para suportar reinício automático do ciclo de 60 dias (inclusive reset de `mode = 'custom'`) quando um envio da nutricionista é aprovado; definir função pura de formatação de ciclo de atendimento (`Pendente de aprovação`, `Atendido em DD/MM`, `Reavaliação vencida`, ou nulo quando sem histórico).

#### 4. `shared/domain/inbody.js` (Create)
*   **Type / Scope**: Shared Domain Schema & Column Translation Map
*   **Proposed Changes**: Centralizar o dicionário versionado de sinônimos de colunas do LookinBody 120 (identificação, composição corporal, obesidade/metabolismo, massa magra e gordura segmentar em 5 regiões, controle de peso e bioimpedância), métricas canônicas mapeadas para `assessment_values` (`Peso`, `% Gordura`, `Massa Muscular Esquelética`), lista de grupos detalhados da balança e funções puras de sanitização contra Formula Injection (`=`, `+`, `-`, `@`).

#### 5. `shared/domain/validation.js` (Modify)
*   **Type / Scope**: Shared Validation Rules
*   **Proposed Changes**: Adicionar validação opcional/formato de `birth_date` (YYYY-MM-DD válida e não futura) no cadastro do aluno, validação dos parâmetros da agenda nutricional (`preferred_window`, data/hora proposta, motivo de devolução/cancelamento) e validação dos dados de dupla confirmação do upload (`confirm_name`, `confirm_internal_code`).

#### 6. `shared/domain/nutrition-appointments.js` (Create)
*   **Type / Scope**: Shared Domain State Machine
*   **Proposed Changes**: Definir máquina de estados (`solicitado`, `proposto`, `confirmado`, `concluido`, `cancelado`), matriz de transições permitidas por papel (`personal` vs `nutritionist`) e construtor de link `wa.me` ("Avisar no WhatsApp") para solicitação, proposta e confirmação sem uso de API paga.

#### 7. `server/db.js` (Modify)
*   **Type / Scope**: SQLite Schema & Versioned Migration Runner
*   **Proposed Changes**: Adicionar runner transacional de migrações via `PRAGMA user_version`; migrar `users` (`role CHECK (...)`, `display_role`), atualizar `students` (`internal_code UNIQUE NOT NULL`, `birth_date`, backfill com `student_code_seq` e `student_code_prefix = 'RM'`) e `assessments` (`source`, `inbody_upload_id`); criar tabelas `inbody_uploads` (incluindo campos de auditoria de rejeição/reversão), `nutrition_appointments`, `notifications` e `audit_logs`; atualizar `wipe(db)` mantendo integridade das FKs e preservando contas `superuser`.

#### 8. `server/services/audit.js` (Create)
*   **Type / Scope**: Backend Audit Service
*   **Proposed Changes**: Expor `recordAudit(db, { actorUserId, actorRole, action, targetType, targetId, details, ip })` e `listAuditLogs(db, filters)` com paginação e filtros para o Painel Superuser.

#### 9. `server/services/notifications.js` (Create)
*   **Type / Scope**: Backend Notifications Service
*   **Proposed Changes**: Criar e consultar notificações direcionadas por papel/usuário (`createNotification`, `listNotificationsForUser`, `markNotificationRead`, `markAllRead`) usadas pela agenda nutricional e pela fila de revisão/aprovação/reprovação.

#### 10. `server/services/auth.js` (Modify)
*   **Type / Scope**: Backend Authentication & Account Management
*   **Proposed Changes**: Mapear papéis canônicos ao criar/autenticar contas, exigir senha mínima de 8 caracteres para novas senhas/alterações *[a unificar, ver seção 2]*, impedir autodesativação ou rebaixamento da última conta `superuser`, aceitar papel inicial `'personal'` no `ensureDefaultUser`, revogar sessões ativas em `setUserActive(..., false)` e registrar eventos de login, falha e alteração de contas via `recordAudit`.

#### 11. `server/middleware/require-auth.js` (Modify)
*   **Type / Scope**: Backend Auth & RBAC Middleware
*   **Proposed Changes**: Manter `requireAuth(db)` e adicionar middleware `requireRole(...roles)` retornando HTTP `403` (`AUTH-403`) com mensagem em português quando `req.user.role` não estiver autorizado.

#### 12. `server/services/students.js` (Modify)
*   **Type / Scope**: Backend Students Service
*   **Proposed Changes**: Gerar `internal_code` único monotonicamente na criação do aluno (bloqueando alterações desse campo no `updateStudent`), persistir `birth_date`, expor DTOs mínimos específicos para busca/card da nutricionista (`listNutritionStudents`, `getNutritionStudentHealthProfile` sem `students.notes` administrativas de treino e com tags de ciclo de atendimento) e registrar consultas de saúde pela nutricionista em `audit_logs`.

#### 13. `server/services/inbody.js` (Create)
*   **Type / Scope**: Backend InBody Parser, Staging & Approval Service
*   **Proposed Changes**: Implementar leitura em memória de CSV (detecção UTF-16 LE / Latin-1 / UTF-8 e separadores `;`, `\t`, `,`) e XLSX via biblioteca auditada; pré-visualização com metadados extraídos do arquivo e alerta para múltiplos pacientes no arquivo; criação de submissão `pending_review` com dupla confirmação, checagem de duplicidade por `file_sha256` / assinatura `(student_id, exam_date, exam_time)` e descarte do binário; ações do estúdio (`approveUpload`, `rejectUpload`, `undoRejection` voltando de `rejected` para `pending_review` com verificação de envio mais recente); na aprovação, gravar `assessments` + métricas canônicas em `assessment_values`, reiniciar lembrete periódico de 60 dias (incluindo reset de `custom`), concluir agendamento `confirmado` aberto mais recente se houver, gerar notificação e registrar auditoria.

#### 14. `server/services/nutrition-appointments.js` (Create)
*   **Type / Scope**: Backend Nutrition Appointments Service
*   **Proposed Changes**: Implementar criação e transições da agenda nutricional em 5 estados (`requestAppointment`, `proposeAppointment`, `returnAppointment`, `confirmAppointment`, `completeAppointment`, `cancelAppointment`, `listNutritionAppointments`), validando papéis permitidos por transição, gerando notificações cruzadas e registrando auditoria.

#### 15. `server/services/dashboard.js` e `server/services/assessments.js` (Modify)
*   **Type / Scope**: Backend Dashboard & Assessments Services
*   **Proposed Changes**: Em `dashboard.js`, incluir contadores e atalhos para envios nutricionais `pending_review` e agendamentos nutricionais pendentes da Rosa; em `assessments.js`, impedir edição via formulário manual de avaliações com `source !== 'manual'` e retornar dados detalhados vinculados a `inbody_upload_id` quando existentes.

#### 16. `server/seed.js` e `server/app.js` (Modify)
*   **Type / Scope**: Seed & HTTP Router Partitioning
*   **Proposed Changes**: Atualizar `seed.js` para popular `internal_code` / `birth_date` de demonstração sem erros na migração; reorganizar `server/app.js` em rotas públicas, comuns autenticadas (`/auth/change-password`, `/notifications/*`, transições de `/nutrition-appointments/*`), `nutritionRouter` (`nutritionist`, `personal`, `superuser`), `studioRouter` (`personal`, `superuser` — com rotas do estúdio e revisão/reversão de envios, sem criação de usuários nem `/demo/*`) e `superuserRouter` (`superuser` — `/users/*`, `/audit-logs`, `/settings/critical`, `/demo/reset`, `/demo/clear`), além de parser dedicado de upload com limite de 5 MB.

#### 17. `src/App.jsx` e `src/lib/auth.jsx` (Modify)
*   **Type / Scope**: Frontend Routing & Role Branching
*   **Proposed Changes**: Ramificar `AuthenticatedApp` após `AuthGate` em `SuperuserApp`, `StudioApp` (para `personal`) e `NutritionistApp`, garantindo que `NutritionistApp` e `SuperuserApp` não dependam de `/api/settings` e não sejam redirecionados para `/atendimento` em telas `<= 760 px`.

#### 18. Interface do Painel Superuser (`src/features/superuser/SuperuserApp.jsx`, `UsersManager.jsx`, `AuditLogsPanel.jsx`) (Create) e `src/features/settings/SettingsPage.jsx` (Modify)
*   **Type / Scope**: Frontend Superuser & Studio Settings UI
*   **Proposed Changes**: Criar painel exclusivo do `superuser` para criação de contas (`personal`, `nutritionist`), alteração de senhas, ativação/desativação, visualização de `audit_logs` e ações críticas de banco/prefixo; garantir que `SettingsPage.jsx` do estúdio não exponha gestão de contas nem reset destrutivo de banco.

#### 19. Portal da Nutricionista (`src/features/nutritionist/NutritionistApp.jsx`, `NutritionistStudents.jsx`, `NutritionistStudentCard.jsx`, `InBodyUploadDialog.jsx`, `NutritionAgendaPage.jsx`) (Create)
*   **Type / Scope**: Frontend Responsive Nutritionist Portal
*   **Proposed Changes**: Shell responsivo (desktop e celular) com aba de alunos pesquisável (nome, código `RM-XXXX`, telefone) exibindo selos de ciclo sem `"Sem InBody"`, ficha somente leitura com todos os dados de saúde (avaliações nutricionais/InBody, medidas manuais, anamnese/PAR-Q, restrições, histórico de consultas), diálogo de envio CSV/XLSX com comparação visual lado a lado e dupla confirmação (Nome + Código interno), fila de envios com status/motivos de reprovação e tela de agenda em 5 estados com notificações e atalho `wa.me`.

#### 20. Melhorias na Interface do Estúdio (`src/features/dashboard/Dashboard.jsx`, `src/features/students/StudentForm.jsx`, `StudentDetail.jsx`, `src/features/evolution/AssessmentsPanel.jsx`, `EvolutionPage.jsx`, `InBodyReviewDialog.jsx` [Create], `NutritionRequestsPanel.jsx` [Create]) (Modify / Create)
*   **Type / Scope**: Frontend Studio UI Updates
*   **Proposed Changes**: Exibir `internal_code` e campo `birth_date` no cadastro/detalhe do aluno; adicionar alertas e ações na `Dashboard` e perfil do aluno para aprovar, reprovar ou **desfazer reprovação** de avaliações nutricionais e responder propostas da agenda nutricional (com atalho `wa.me`); ajustar `AssessmentsPanel` e `EvolutionPage` para exibir os gráficos principais consolidados sem selo `InBody`/`Manual` e renderizar detalhes extensos de bioimpedância/segmentar em seção própria sem afetar o `AssessmentForm`.

#### 21. Testes Automatizados (`tests/auth.test.js`, `tests/services.test.js`, `tests/domain.test.js`, `tests/rbac-inbody.test.js` [Create]) e Especificação (`docs/spec/`) (Modify / Create)
*   **Type / Scope**: Automated Test Suite & Esteira Spec Sync
*   **Proposed Changes**: Expandir `tests/auth.test.js` e criar `tests/rbac-inbody.test.js` cobrindo matriz de bloqueio HTTP `403` por papel (incluindo tentativas da Rosa em rotas `superuser` e da nutricionista em rotas de treino/estúdio), migração `PRAGMA user_version` com backfill de `internal_code`, máquina de estados de 5 estados, parsing + sanitização Formula Injection + descarte do binário + SHA-256, fluxo `pending_review -> rejected -> pending_review (undo) -> approved` e reset de lembrete (incluindo modo `custom`). Após aprovação final do documento no `egm-review`, consolidar os novos IDs (`RF`, `RN`, `RNF`, `RNF-SEG`) em `docs/spec/`.

### Verification Plan

*   **Compilation/Build**: `npm run build` dentro de `C:\Users\allan\Projetos\rosa-maria-health-club` deve finalizar com código `0` e sem avisos de módulos inválidos ou erros de bundle no Vite.
*   **Unit & Domain Tests**: `npm test` (Vitest) validando funções puras de `shared/domain/roles.js`, `shared/domain/inbody.js`, `shared/domain/nutrition-appointments.js`, `shared/domain/evolution.js` e `shared/domain/validation.js` com cobertura dos critérios de aceite.
*   **Integration & RBAC Security Tests**: Suíte automatizada em `tests/auth.test.js` e `tests/rbac-inbody.test.js` executando requisições HTTP contra `createApp(db)` em memória (`:memory:`) para verificar:
    1. Matriz completa `403` para `nutritionist` e `personal` fora de suas rotas (especialmente criação de usuários e `/demo/*` restritos a `superuser`).
    2. Migração idempotente de banco já populado sem perda de dados e com geração única de `internal_code`.
    3. Upload CSV/XLSX (com casos válidos, multi-paciente, duplicidade SHA-256 e células com `=CMD`), garantindo ausência de arquivo salvo em disco, bloqueio de edição manual sobre avaliação aprovada, transição de desfazer reprovação e reinício correto de lembrete de 60 dias (inclusive de modo `custom`).
*   **Manual Staging Smoke Check**: Após deploy em homologação/Oracle com backup prévio do SQLite, validar login dos papéis `superuser`, `personal` e `nutritionist` em desktop e viewport mobile (`360 px`), além do recebimento e calibração contra 1 CSV e 1 XLSX fictícios exportados do LookinBody 120.

--------------------------------------------------------------------------------

*Drafted with EGM*
