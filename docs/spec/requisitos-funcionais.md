# Requisitos funcionais

Prioridade MoSCoW. Verificação: **T** = teste automatizado, **D** = demonstração no roteiro de aceite,
**I** = inspeção.

> **REVISÃO 20/12/2026 (decisões do Allan: sistema na nuvem, login e senha).** O sistema roda na nuvem
> (Oracle, HTTPS). Não há computador no estúdio que hospede o sistema, nem rede local, IP, porta,
> certificado local ou pendrive. Onde o texto antigo diz "computador" para se referir ao servidor, leia
> **"sistema na nuvem"**. Valem as alterações abaixo, que prevalecem sobre o texto antigo: RF-13 (usuário e
> senha, ADR-0012), RF-14 (backup criptografado em outra hospedagem, ADR-0014), RF-15 (atualização na nuvem,
> sem pendrive, ADR-0013) e RF-16 (avisos de conexão e disco, sem rede local). Digital: ADR-0015 e ADR-0009.
> Critérios descartados ficam marcados com "(descartado em dd/mm: motivo)" e são mantidos para rastreio.

## Já existentes (continuam valendo — Allan, 29/11/2026)

Implementados no protótipo; os critérios estão em `prompt_rosa_maria_health_club.md` (raiz do repositório)
§5 e §11 e nos testes de `tests/`. Esta rodada não muda o comportamento deles, mas eles entram na matriz de
ambientes (RNF-01 a RNF-06) e passam a funcionar sem conexão com o sistema onde indicado em RF-11.

| ID | Funcionalidade | Origem | Prioridade |
| --- | --- | --- | --- |
| RF-01 | Visão geral (dashboard) calculada dos dados | prompt §5.1 | Must |
| RF-02 | Cadastro de alunos (criar, editar, inativar) | §5.2 | Must |
| RF-03 | Biblioteca de exercícios com foto do aparelho | §5.3 | Must |
| RF-04 | Treinos (ex-"blocos") reutilizáveis com parâmetros por exercício | §5.4 | Must |
| RF-05 | Agenda e programação semanal com horários livres e capacidade | §5.5 | Must |
| RF-06 | Consulta de treino no celular (modo atendimento) | §5.6 | Must |
| RF-07 | Marcação de treino feito — **substituída por RF-19** (Allan, 29/11/2026) | §5.7 | Must |
| RF-08 | Frequência, faltas e remarcações (com busca e paginação 25/50/75/100) | §5.8 | Must |
| RF-09 | Avaliação física e evolução com medidas extensíveis | §5.9 | Must |
| RF-10 | Histórico preservado | §5.10 | Must |

## Novos nesta rodada

### RF-11 — Celular funciona sem conexão com o sistema (Must)

Como Rosa, quero usar o celular no atendimento mesmo sem conexão com o sistema na nuvem, para não parar
a aula.

- **CA-11.1** Dado que o celular já sincronizou ao menos uma vez, quando o sistema na nuvem estiver
  inacessível (sem conexão), então a Rosa vê a agenda e os treinos (com exercícios e parâmetros) do dia e dos
  próximos 14 dias. (T, D)
- **CA-11.2** Dado o sistema inacessível, quando a Rosa marca presença, falta ou treino feito, então
  a marcação aparece na hora na tela, com o indicador "aguardando envio". (T, D)
- **CA-11.3** Dado marcações pendentes, quando o celular volta a ter conexão com o sistema na nuvem,
  então as pendências são enviadas sem ação da Rosa, o indicador some e o sistema mostra as
  marcações. (T, D)
- **CA-11.7** Dado o sistema inacessível, quando a Rosa lança uma avaliação física nova no celular,
  então ela fica pendente e é enviada na sincronização; depois de enviada, sai do celular. O celular
  não mostra avaliações anteriores nem a evolução. (T)
- **CA-11.4** Dado marcações pendentes, quando o celular é desligado, o app fechado ou passam-se 30
  dias, então nada se perde (não há prazo de validade das pendências). (T)
  *Por plataforma (ADR-0016, 21/12/2026):* no Android (Chrome ou PWA instalado) a pendência também é enviada com
  o app fechado ou trancado, quando volta a conexão. No iPhone não há envio com o app fechado: a pendência fica no
  celular e sobe na próxima abertura. Em todas, nada se perde.
- **CA-11.5** Dado o sistema inacessível, quando a Rosa tenta uma ação que exige conexão (cadastros,
  remarcação, editar programação), então a tela diz que aquilo precisa de conexão com o sistema, sem
  erro técnico. (T) *[DECISÃO PENDENTE DO ALLAN: quais ações continuam exclusivas da tela de computador
  depois da migração para a nuvem; ver docs/handoff/pendencias-de-decisao.md.]*
- **CA-11.6** A Rosa vê em qualquer tela do celular se está **conectada ao sistema** ou **sem conexão com o
  sistema**, e há quanto tempo foi a última sincronização. (D)

### RF-12 — Conflito de alterações sinalizado (Must)

Como Rosa, quero saber quando a mesma informação foi mudada em dois lugares, para conferir qual vale.

- **CA-12.1** Dado que a mesma marcação foi alterada no celular (offline) e no computador, quando
  sincroniza, então vale a alteração mais recente (RN-01) e o registro fica sinalizado "conflito". (T)
- **CA-12.2** Dado um conflito, quando a Rosa abre o aviso, então vê as duas versões (valor, onde e
  quando foi feita) e pode manter a que valeu ou trocar pela outra; ao escolher, o aviso some. (T, D)
- **CA-12.3** Enquanto houver conflito sem conferência, a Visão geral mostra um aviso com a quantidade.
  (D)

### RF-13 — Login por usuário e senha (Must) [revisado em 20/12/2026, ADR-0012: os CA de código de acesso estão SUPERADOS]

> *Revisado em 20/12/2026: ADR-0012 (aceito) troca o código de acesso por usuário e senha com papéis
> (personal, nutritionist, superuser). Os CA-13.1, 13.5, 13.6 e 13.8 abaixo ficam marcados como descartados;
> a redação nova dos critérios de senha é a aprovar pelo Allan.*

Como Rosa, quero que só eu abra o sistema, para proteger os dados dos alunos.

- **CA-13.1** Na primeira configuração e na criação de cada usuário, o sistema gera uma **senha
  provisória**, mostra uma única vez e obriga a troca no primeiro acesso (AUTH-307). (T, D)
  *Redação nova a aprovar pelo Allan (ADR-0012). Era: código `RM-` + 6 números e código de recuperação,
  descartado em 20/12: ADR-0012, sem código de acesso.*
- **CA-13.2** O sistema bloqueia conforme RN-11: no computador após 15 min sem uso. No celular, a trava é feita
  pelo próprio PWA (digital ou código do aparelho, ADR-0015), em iPhone e Android pelo navegador. Decisão do
  Allan (21/12/2026): o celular trava ao abrir do zero e ao voltar depois de mais de 5 min fora (ADR-0009). O
  aviso "Continuar usando" aparece só antes do bloqueio por falta de uso no computador (60 s antes). No celular
  não há aviso antes da trava. Depois dos 5 min fora, a trava apenas tranca a cópia local (não apaga nada; a fila
  e o aparelho continuam guardados). (T)
- **CA-13.3** (descartado em 20/12: o login agora é online, sem conferência offline; ADR-0012.)
- **CA-13.4** Depois de 5 erros seguidos, cada nova tentativa de senha exige uma espera crescente (RN-04). (T)
- **CA-13.5** (descartado em 20/12: a troca de código de recuperação não existe mais; a troca de senha é feita
  pelo superuser, ADR-0012. Redação a aprovar.)
- **CA-13.6** (descartado em 20/12: troca de código de acesso nas Configurações; agora é troca de senha própria,
  redação a aprovar.)
- **CA-13.7** No celular, depois do login, a Rosa desbloqueia com a **digital/biometria do aparelho**
  (WebAuthn, iPhone e Android pelo navegador, ADR-0015). A alternativa à digital é a **senha** (aparelho sem
  biometria ou digital falhando; ADR-0012, a aprovar). Trava após 5 min fora do app. Funciona sem conexão
  com o sistema. (T, D)
- **CA-13.8** (descartado em 20/12: não há código a trocar no celular; a troca de senha e a sessão no celular
  são redação a aprovar, ADR-0012.)

### RF-14 — Backup automático em outra hospedagem (Must) [revisado em 20/12/2026, ADR-0014: cópia criptografada enviada ao Cloudflare R2]

> *Revisado em 20/12/2026: ADR-0014 troca o e-mail por cópia criptografada em outra hospedagem (Cloudflare R2).
> Os CA-14.1 a 14.6 abaixo valem nesta forma; o texto de e-mail e de código de recuperação está descartado.*

Como Rosa, quero uma cópia dos dados fora do sistema todo dia, para não perder nada se o servidor
quebrar ou sumir.

- **CA-14.1** Nas Configurações, a Rosa escolhe o horário (sugestão 05:00) e pode fazer um backup de
  teste. A conta do Cloudflare R2 e a chave pública ficam no servidor, configuradas pelo Allan. (D)
- **CA-14.2** No horário escolhido, o sistema envia em segundo plano, para o Cloudflare R2, uma cópia
  criptografada do banco e das fotos dos alunos. Fotos de exercícios não entram; laudos da nutricionista
  não entram como arquivo (InBody importado para o banco, ver decisão (i)). As fotos dos alunos vão de forma
  incremental (cada arquivo uma vez); o banco vai inteiro todo dia. Retenção de 30 dias. (T)
- **CA-14.3** (descartado em 20/12: o backup roda no servidor na nuvem e não depende de computador ligado.)
- **CA-14.4** Desde a primeira falha, aparece **no painel admin (`/admin`, Saúde do sistema)** o alerta
  "Alerta, estamos enfrentando problemas ao realizar o backup | Cód. de erro <código>", com código BKP- da
  lista de RN-06. Não aparece na tela da Rosa. (T, D)
- **CA-14.5** As Configurações mostram data e hora do último backup que deu certo. (D)
  *[DECISÃO PENDENTE DO ALLAN: se a Rosa vê o status na Configurações, ou só o admin; ver pendencias-de-decisao.md.]*
- **CA-14.6** Com o acesso ao R2 e a chave privada do Allan, o sistema restaura os dados num servidor novo.
  Fotos de exercícios ficam em branco (a Rosa tira de novo); fotos dos alunos voltam. (T, D)

### RF-15 — Atualização segura (Must) [revisado em 20/12/2026: sem pendrive; atualização na nuvem, ADR-0013]
> *Revisado em 20/12/2026: ADR-0006 (pendrive) descartado. O caminho de atualização na nuvem é **a definir pelo
> Allan** [DECISÃO PENDENTE DO ALLAN: como o sistema é atualizado na nuvem (script, Git, painel).] Não há código
> de atualização nem teste ainda. CA-15.2 sem certificado.*

Como Allan, quero atualizar o sistema na nuvem, com o caminho a definir, sem risco, para manter o
sistema funcionando para a Rosa.

- **CA-15.1** A atualização faz uma cópia dos dados antes de mexer em qualquer arquivo. (T)
- **CA-15.2** Dados, fotos e configurações são preservados. (T)
- **CA-15.3** Se qualquer passo falhar, o sistema volta sozinho à versão anterior e continua abrindo
  com os dados de antes. (T)
- **CA-15.4** Ao final, mostra a versão instalada e se deu certo, em português simples. (D)
- **CA-15.5** O celular percebe a versão nova sozinho na próxima conexão, sem desinstalar o app. (D)

### RF-16 — Avisos de ambiente (Should)

Como Rosa, quero entender o que está errado quando algo do ambiente falha, para saber se ligo para o
Allan.

- **CA-16.1** (descartado em 20/12: o endereço do sistema é fixo na nuvem, sem rede local nem IP; o celular não
  precisa mais achar o computador.)
- **CA-16.2** O alerta de disco do servidor aparece **somente no painel admin (`/admin`, Saúde do
  sistema)**, com código da lista de RN-06, e não nas Configurações nem na Visão geral. Limite:
  *[DECISÃO PENDENTE DO ALLAN: só 1 GB livre, ou 1 GB ou 10% livre; o painel diz "1 GB ou 10%" e o código usa só 1 GB.]* (T)
- **CA-16.3** Toda falha de ambiente exibida à Rosa tem mensagem em português e código de erro da lista
  de RN-06. (I)
- **CA-16.4** Se o celular ficar 2 minutos seguidos sem alcançar o sistema (sem internet ou servidor fora
  do ar), mostra o aviso com "Tentar de novo" e o código `NET-102`; some quando a conexão volta. Não
  depende de rede local. (T)

### RF-17 — Central de notificações (Must)

Como Rosa, quero um lugar único com os avisos do sistema, para não deixar nada passar.

- **CA-17.1** No celular, a central mostra quantas marcações ainda não foram enviadas ao sistema ("Há X marcações neste celular que ainda não foram enviadas"). (T, D)
- **CA-17.2** Na central da Rosa, aparecem avisos de conflitos, atualização e faltas a remarcar, cada um
  com data e hora, e indica quantos não foram lidos. Avisos de backup e de disco ficam só no painel admin
  (CA-14.4 e CA-16.2), não na central. (T, D)
- **CA-17.3** Ao abrir um aviso, ele vai para a tela onde se resolve o assunto. Avisos que dependem de
  uma ação (conflito) só somem quando o assunto for resolvido. (T)
- **CA-17.4** Se um celular passar **3 dias** sem sincronizar, o sistema avisa "O celular
  {nome} não sincroniza há 3 dias" e o celular avisa "Este celular não sincroniza há 3
  dias"; os dois avisos somem na próxima sincronização (Allan, 29/11/2026). (T)
- **CA-17.5** O nome do celular nos avisos e conflitos é "Android" ou "iPhone", conforme o aparelho,
  e pode ser renomeado na tela Configurações > Celular (Allan, 29/11/2026). (T)
  **Revisado em 21/12/2026:** o iPhone tem paridade com o Android (Allan, 21/12/2026): a trava e a instalação
  na Tela de Início seguem o ADR-0015. O nome "iPhone" continua igual.

### RF-18 — Falta com sugestão de remarcação (Must)

Como Rosa, quero ser lembrada de remarcar cada falta e ver onde encaixar o aluno, para controlar faltas
e remarcações.

- **CA-18.1** Quando uma falta é registrada (no computador ou vinda do celular), aparece na central da
  Rosa a notificação "<Aluno> faltou, remarcar?". (T)
- **CA-18.2** Ao abrir, a agenda mostra os horários **lotados em vermelho** e os **com vaga em verde
  sutil**, com os melhores horários (RN-09) destacados no topo. (T, D)
- **CA-18.3** Escolher um horário cria a remarcação pelas regras existentes (RN-E1, RN-E3); a
  notificação some. A Rosa também pode dispensar a notificação ("não vai remarcar"). (T)
- **CA-18.4** As cores nunca são o único sinal: lotado/livre também aparece em texto ou ícone (WCAG). (T)

### RF-19 — Marcar exercício por exercício (Must) — muda RF-07

Como Rosa, quero marcar cada exercício feito durante a aula, para ver o que o aluno já fez e o que
falta (Allan, 29/11/2026).

- **CA-19.1** No modo atendimento, cada exercício do treino tem uma caixa de marcação; o botão
  "Marcar treino como realizado" deixa de existir. (T, D)
- **CA-19.2** Ao marcar, o nome e os parâmetros do exercício ficam riscados e esmaecidos, mas
  continuam legíveis (contraste de pelo menos 4,5:1); o leitor de tela anuncia "feito". Desmarcar volta ao normal. (T, D)
- **CA-19.3** Cada marcação grava data, hora, aluno, treino e exercício, com a fotografia da prescrição
  daquele exercício (RN-E5). (T)
- **CA-19.4** Quando todos os exercícios do treino estão marcados, o treino conta como realizado
  (RN-12); o selo mostra o andamento, ex.: "1/2 exercícios". (T)
- **CA-19.5** Funciona sem conexão com o sistema, como as outras marcações do celular (RF-11). (T)
- **CA-19.6** A caixa de marcação tem área de toque de pelo menos 24 px e funciona pelo teclado. (T)

### Primeiro card da implementação

A lista `docs/suporte/codigos-de-erro.md` (RN-06) é feita antes de RF-14, RF-15 e RF-16, porque os
testes desses requisitos dependem dela.

## Fora do escopo (Won't, nesta rodada)

- Planilha/CRM do Léo (assinaturas, pagamentos) — ideia para o futuro.
- ~~Acesso pela internet, nuvem ou qualquer serviço com custo recorrente.~~ *(superado em 21/12/2026: o sistema roda na nuvem e o backup usa o Cloudflare R2, com custo recorrente pequeno; ADR-0013 e ADR-0014.)*
- Cadastros, remarcações e edição de programação pelo celular sem conexão com o sistema.
- Backup das fotos de exercícios e aparelhos (só as fotos dos alunos entram, RF-14; laudos da nutricionista são importados para o banco, sem arquivo).
- Novas funcionalidades de negócio além das listadas.
- Contas de aluno (login do aluno). Os papéis de acesso (personal, nutricionista e superuser) estão **dentro** do escopo (RF-13, ADR-0012).

## Balança InBody: motor de leitura da planilha (nutricionista)

- **Como acha os dados:** pelo nome do cabeçalho da linha 1 da aba "InBody" (ou da primeira aba, se não houver), nunca pela posição. Trocar a ordem das colunas ou incluir colunas novas não quebra a leitura.
- **Catálogo:** `shared/domain/inbody-columns.js` lista cada campo do exame com os nomes (aliases) que a exportação pode usar, tipo (número, nível, data, texto) e unidade. Colunas de contato, endereço, observações e dados médicos são reconhecidas e nunca importadas. Coluna que não está no catálogo aparece como "não reconhecida" e não impede a importação.
- **Conversão:** vírgula decimal, unidade no fim do valor, "-" como vazio, "Level 7" como 7, datas `AAAA.MM.DD.` (com hora opcional) e número de série do Excel. Data que não existe no calendário e texto em campo numérico viram erro ou aviso, sem mostrar o valor.
- **Mapeamento configurado:** a nutricionista pode informar, em Configurações > Balança InBody, o nome da coluna de cada campo. Coluna vazia usa o nome padrão do catálogo; coluna configurada que não existe na planilha usa o padrão e gera aviso; duas colunas com o mesmo nome não são aceitas.
- **Chave anti-duplicidade:** aluno + data e hora do exame. O "ID" da planilha é só rótulo do exame e não entra na chave. Reimportar a mesma planilha não cria exame repetido, dentro do arquivo nem em relação ao que já existe.
- **Bloqueios:** sem aluno escolhido, sem coluna de data, sem nenhuma coluna da balança (aba errada) ou com mais de um aluno na planilha, a importação não acontece e a resposta diz o motivo.
- **Ainda não existe:** rota de envio e gravação dos exames. A especificação atual do portal está em `docs/spec/portal-nutricionista.md`.
