# Portal da nutricionista: especificação atual

**Status:** vigente. Substitui `docs/designs/portal-nutricionista-evolucao.md`, que ficou como histórico.
**Decisões registradas:** 16/12/2026 e 31/12/2026 (ver seção 3).
**Público:** quem vai construir e testar o portal. Termos do `docs/spec/glossario.md`.

---

## 1. Objetivo

A nutricionista registra os exames da balança InBody 120 no perfil do aluno, de duas formas: envia a planilha exportada pelo LookinBody 120 ou digita os dados à mão. Nada entra no histórico do aluno antes de a **personal** conferir e aprovar.

- **Quem envia:** só a nutricionista (papel `nutritionist`). A personal (`personal`) não sobe planilha, nem como reserva; ela aprova.
- **Onde:** página própria da nutricionista, responsiva. Se ela estiver sem computador, usa o celular.
- **O que o superusuário vê:** nenhum dado de saúde.

---

## 2. O que já existe (e o que falta)

| Item | Situação nesta branch (`feat/portal-nutricionista`) | Onde |
| --- | --- | --- |
| Papéis `personal`, `nutritionist`, `superuser` | Existe. Login por usuário e senha. | ADR-0012, `shared/domain/permissions.js` |
| Permissões da nutricionista | Hoje só tem as rotas de `/nutritionist/settings`. Não há rota de ficha, busca nem envio. | `shared/domain/permissions.js` |
| Página "em preparação" | A nutricionista ainda cai nesta tela. | `src/features/nutricionista/PortalEmPreparacao.jsx` |
| Configurações da nutricionista | Existe, com 5 abas: Minha senha, Meu perfil, Balança InBody, Modelo do laudo, Avisos. | `src/features/nutricionista/NutricionistaSettingsPage.jsx`, `server/services/nutritionist-settings.js` |
| Motor da planilha | Existe como função pura (não lê arquivo nem banco). Acha as colunas pelo nome do cabeçalho, converte valores, separa exames novos dos já importados e aplica os bloqueios. Não está ligado a nenhuma rota. Hoje usa o nome da coluna só para bloquear planilha com mais de um aluno; não devolve nome nem data de nascimento para conferência. | `shared/domain/inbody-import.js`, `shared/domain/inbody-columns.js` |
| Código interno `RM-XXXX` | **Não existe ainda.** Não há `internal_code` nem `birth_date` no banco nem no serviço de alunos. | `server/db.js`, `server/migrations.js`, `server/services/students.js` |
| Trilha de auditoria | Existe a tabela `audit_log` (data, usuário, papel, ação, alvo, detalhe, IP), gravada por `writeAudit`. | `server/migrations.js`, `server/services/admin-logs.js` |
| Painel do superusuário (`/admin`) | Existe: logs, saúde, usuários e auditoria. | `docs/spec/painel-administrativo.md` |
| Regra de senha (10 caracteres, 1 maiúscula, 1 especial) | Feita na branch `feat/regra-de-senha` (commit `0e9f47c`). Nesta branch ainda vale só a regra antiga. | Decisão D15 |
| Ainda não existe | Busca de aluno pela nutricionista, ficha de saúde dela, código `RM-XXXX`, envio e gravação de exames, fila de aprovação, aviso à personal, Evolução com dados da balança. | Fatias F1 a F4 |

---

## 3. Decisões

As datas vêm do registro das decisões. Quando o registro não separa a data de um item, ele aparece como "16/12 ou 31/12/2026".

| # | Decisão | Data |
| --- | --- | --- |
| D1 | Só a nutricionista envia exames (planilha ou digitação à mão). A personal não sobe planilha, nem como reserva. | 31/12/2026 |
| D2 | Portal responsivo: funciona no computador e no celular. | 31/12/2026 |
| D3 | Página própria da nutricionista: busca o aluno por nome, código RM ou telefone; mostra a ficha de saúde **somente leitura** (avaliações, medidas, anamnese/PAR-Q e restrições); sobe a planilha no perfil do aluno. | 16/12 ou 31/12/2026 |
| D4 | Código interno do aluno com prefixo `RM-` (`RM-XXXX`). Sem CPF. | 31/12/2026 |
| D5 | A planilha é lida pelo **nome da coluna**, não pela posição. A planilha real tem 87 colunas: **77 de dados do exame** (gravadas em cada exame) e **10** de contato, endereço, observação e dados médicos (nunca gravadas). | 16/12 e 31/12/2026 |
| D6 | Chave anti-duplicidade: **aluno + data e hora do exame**. O "ID" da planilha é só rótulo e não entra na chave. Reimportar a mesma planilha é seguro. | 16/12/2026 |
| D7 | Bloqueios (a importação não acontece e a tela diz o motivo): sem aluno escolhido, sem coluna de data, aba errada, mais de um aluno na planilha. | 16/12 ou 31/12/2026 |
| D8 | O arquivo original **não é guardado**. Só os dados extraídos ficam, processados em memória, com limite de 5 MB. | 16/12 ou 31/12/2026 |
| D9 | Coluna desconhecida: só um aviso com o nome da coluna; o valor não é gravado. Se a balança mudar, o superusuário vincula a coluna pelo painel (o editor ainda não existe: item futuro, F5). | 31/12/2026 |
| D10 | Todo envio (planilha ou digitação) vira exame **pendente de aprovação**. Um aviso vai para a **personal**. | 31/12/2026 |
| D11 | A personal abre a ficha do aluno com o exame pendente, confere e dá o OK. Só então o exame entra no perfil e na Evolução. Motivo: evitar que a planilha do aluno A seja gravada no aluno B (e que seja preciso apagar dado do banco). | 31/12/2026 |
| D12 | A personal pode **reprovar com motivo** (o motivo fica visível à nutricionista) e **desfazer a reprovação**. | 31/12/2026 |
| D13 | Evolução: gráficos principais com **peso, % de gordura e massa muscular**. Os demais dados ficam numa seção detalhada, agrupada por categoria da coluna. Sem selo fixo "InBody" ou "Manual". | 31/12/2026 |
| D14 | Auditoria: registrar o acesso da nutricionista a dado de saúde e o envio, a aprovação, a reprovação e a reversão. Gravar **só nomes de campo**, nunca valores. | 16/12 ou 31/12/2026 |
| D15 | Senha de login (todos os papéis): mínimo de 10 caracteres, 1 letra maiúscula e 1 caractere especial. Vale só ao criar ou trocar senha. | 31/12/2026 |
| D16 | Perfil do aluno (o aluno ver os próprios dados) é a **última** etapa (F6). Até lá, contas de aluno ficam fora do escopo. Os dados passam antes pela nutricionista, depois pela personal, e só no fim chegam ao aluno. | 31/12/2026 |
| D17 | Fora do escopo agora: API paga do LookinBody e WebSocket. | 16/12 ou 31/12/2026 |
| D18 | **A decidir** (plano antigo, não decidido): agenda nutricional em 5 estados e atalho de WhatsApp. | a decidir |

---

## 4. Fluxos

### 4.1 Envio pela nutricionista

```mermaid
flowchart LR
  A[Busca o aluno] --> B[Abre a ficha somente leitura]
  B --> C{Como envia?}
  C -->|Planilha| D[Sobe o arquivo]
  C -->|Digitação| E[Preenche os campos]
  D --> F[Prévia com conferência]
  E --> F
  F -->|Bloqueio| G[Mostra o motivo, nada é gravado]
  F -->|Confirma| H[Exame: pendente de aprovação]
  H --> I[Aviso para a personal]
```

1. Busca o aluno por nome, código `RM-XXXX` ou telefone.
2. Abre a ficha de saúde (somente leitura).
3. Escolhe **enviar planilha** ou **digitar à mão**. O formato da planilha (CSV ou XLSX) está em aberto (seção 7).
4. Na planilha, o sistema lê as colunas e mostra a prévia: data e hora do exame, rótulo "ID", peso, % de gordura e massa muscular, e colunas não reconhecidas (só o nome).
5. Se houver bloqueio (D7), mostra o motivo e não grava nada.
6. Se o exame já existe (mesmo aluno, mesma data e hora), não cria outro: avisa que já foi importado.
7. Ao confirmar, o exame vira **pendente de aprovação** e o arquivo é descartado da memória (D8).

### 4.2 Aprovação pela personal

1. Recebe o aviso de exame pendente.
2. Abre a ficha do aluno com o exame pendente.
3. Confere os dados: nome, código RM, telefone e data de nascimento do cadastro; data e hora do exame, rótulo "ID", quem enviou e quando; peso, % de gordura e massa muscular. Se a planilha trouxer identificação diferente do cadastro, a divergência aparece destacada (ver seção 7: o motor ainda não devolve esses dados).
4. Dá o **OK**: o exame entra no perfil e na Evolução.
5. Ou **reprova** com motivo.

### 4.3 Reprovação e desfazer

```mermaid
stateDiagram-v2
  [*] --> pendente: nutricionista envia
  pendente --> aprovado: personal aprova
  pendente --> reprovado: personal reprova com motivo
  reprovado --> pendente: personal desfaz a reprovação
```

- **Reprovado:** fica no histórico com o motivo, visível à nutricionista. Não aparece na Evolução.
- **Desfazer:** volta para pendente de aprovação, sem nova planilha.
- Toda transição vai para a auditoria (D14).
- Como a nutricionista corrige um envio reprovado é uma pergunta em aberto (seção 7).

---

## 5. Fatias de implementação

| Fatia | Entrega | Critérios de aceite |
| --- | --- | --- |
| **F1** Busca e ficha de saúde (só leitura) | Página da nutricionista com busca e ficha somente leitura. Pré-requisito: código `RM-XXXX` e data de nascimento no cadastro do aluno (hoje não existem). | 1. Acha o aluno por nome, código RM e telefone. 2. Mostra avaliações, medidas, anamnese/PAR-Q e restrições, sem permitir edição. 3. Cada abertura de ficha grava na auditoria. 4. Superusuário não acessa a ficha de saúde (403). 5. Nutricionista não acessa treino, cargas nem agenda da personal (403). |
| **F2** Envio da planilha e digitação à mão | Envio com prévia e conferência; digitação manual | 1. Reconhece os 77 campos de dados pelo nome das colunas, com planilha de exemplo fictícia. 2. Os bloqueios (D7) impedem a importação e mostram o motivo. 3. Reimportar não cria exame repetido. 4. Nada do arquivo fica gravado em disco. 5. Coluna desconhecida gera aviso só com o nome, sem valor. 6. Digitação à mão cria exame pendente do mesmo jeito. |
| **F3** Fila de aprovação e avisos | Aprovar, reprovar, desfazer; aviso para a personal | 1. Envio gera aviso para a personal. 2. Aprovado entra no perfil e na Evolução. 3. Reprovado guarda o motivo, visível à nutricionista. 4. Desfazer volta o exame para pendente sem nova planilha. 5. Todas as ações entram na auditoria, só com nomes de campo. |
| **F4** Evolução com dados detalhados | Gráficos principais e seção detalhada | 1. Gráficos de peso, % de gordura e massa muscular, sem selo "InBody" ou "Manual". 2. Demais dados em seção própria, agrupados por categoria. 3. Nenhum dado de contato aparece. |
| **F5** Editor de mapeamento (superusuário) | Vincular coluna a campo pelo painel `/admin` | 1. O superusuário vincula uma coluna nova sem mudar código. 2. A mudança fica na auditoria. 3. Nenhum valor de saúde aparece na tela. |
| **F6** Perfil do aluno | Aluno vê os próprios dados | 1. Conta de aluno própria, com login. 2. Vê só os próprios dados. 3. Escopo de contas de aluno confirmado antes de começar (seção 7). |

---

## 6. Segurança e LGPD

- **Dado de saúde:** avaliações, medidas, anamnese/PAR-Q e restrições. Quem lê: a nutricionista (ficha e envio) e a personal (ficha e aprovação). O superusuário não vê dado de saúde.
- **Papéis:** o que está fora do papel responde 403.
- **Identificação sem CPF:** só o código `RM-XXXX`, nome, telefone e data de nascimento para conferência.
- **Arquivo bruto:** não é gravado (nem em `/uploads` nem em pasta pública). Processado em memória, com limite de 5 MB.
- **Nome e data de nascimento da planilha:** usados só para conferência e não gravados como dado do exame (seção 7, item 3).
- **Mensagens:** aviso e bloqueio não mostram o valor da célula, só a linha, o campo e o motivo.
- **Auditoria:** tabela `audit_log`, retenção de 180 dias (ver `docs/spec/painel-administrativo.md`). Registra acesso à ficha de saúde, envio, aprovação, reprovação e desfazer. Grava nomes de campo, nunca valores.
- **Nada de segredo:** nenhuma chave, senha ou token em tela, log ou documento.

---

## 7. Pontos a decidir e conferir

1. **Mapeamento de colunas (conflito).** D9 manda o vínculo ser feito só pelo superusuário, mas a tela da nutricionista já tem a aba "Balança InBody" com mapeamento, e o texto antigo de `docs/spec/requisitos-funcionais.md` também prevê esse mapeamento. Decidir: a aba vira só leitura ou sai.
2. **Contagem de campos.** Os 77 campos de dados do catálogo se dividem assim: 73 valores do exame, mais data e hora e rótulo "ID" (gravados com o exame), mais nome e data de nascimento (só conferência). Ou seja, a decisão D5 ("77 gravadas") precisa ser confirmada: são 75 gravados ou 77.
3. **Divergência de cadastro.** Para a personal ver divergência, o motor precisa devolver nome e data de nascimento da planilha, mesmo sem gravar. Decidir o que fica guardado até a aprovação: por exemplo, só o aviso "nome diverge", sem o valor. Hoje o motor não expõe esses dados. Conferir na planilha real quais campos de identificação existem.
4. **Reenvio após reprovação.** A regra D6 recusa qualquer exame com o mesmo aluno, data e hora. Então, se a nutricionista corrigir a planilha e reenviar depois de uma reprovação, o sistema bloqueia. Decidir: a correção substitui o exame reprovado ou entra como novo envio?
5. **Aprovação por exame ou por envio.** Uma planilha pode trazer mais de um exame do mesmo aluno. Decidir se a personal aprova ou reprova cada exame separado ou o envio inteiro.
6. **Dupla confirmação no envio** (digitar nome e código antes de enviar). Estava no desenho antigo e não aparece nas decisões de 16/12 e 31/12. Manter ou tirar.
7. **Aviso à nutricionista** quando a personal aprova ou reprova. Não foi decidido; só o aviso à personal foi.
8. **Aluno inativo.** O desenho antigo fala em "aluno ativo". Confirmar se exame pode ser enviado para aluno inativo.
9. **Formato da planilha.** O desenho antigo fala em CSV e XLSX. Confirmar com o arquivo real exportado pelo LookinBody 120.
10. **Validação do formato em memória.** O desenho antigo pedia neutralizar fórmulas em célula (texto que começa com `=`, `+`, `-` ou `@`). Não está nas decisões de 16/12 e 31/12; se for mantido, vira requisito da F2. O motor atual não faz isso.
11. **Senha.** A regra de 10 caracteres, maiúscula e especial está na branch `feat/regra-de-senha`, não nesta. Nesta branch, a regra antiga ainda vale. Os documentos antigos dizem 8 e 16 caracteres. A senha provisória do painel (16 caracteres, `docs/spec/painel-administrativo.md`) é outra regra: confirmar que continua assim. Testes travados só podem ser alterados com autorização (a autorização de 31/12 cobre a regra de senha).
12. **Prefixo `RM-`.** Decidido em 31/12/2026. O item 14 de `docs/handoff/pendencias-de-decisao.md` ainda está aberto e deve ser fechado.
13. **Abas de configurações.** O pedido de origem fala em 6 abas, mas a tela de configurações da nutricionista tem 5 (verificado no código). Confirmar qual tela é a referência dessa contagem.
14. **Agenda nutricional em 5 estados, selos de ciclo ("Atendido em", "Reavaliação vencida") e atalho de WhatsApp:** a decidir. Não entram nas fatias F1 a F6.
15. **Balança mudou antes da F5.** Enquanto o editor não existe, coluna nova vira aviso e o exame entra sem ela. Confirmar que é aceitável.
