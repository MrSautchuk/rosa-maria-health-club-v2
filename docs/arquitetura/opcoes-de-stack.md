# Opções de stack — Rosa Maria Health Club (aprovação 2)

Autor: Arquiteto (tech-lead) · Data: 29/11/2026 · Etapa 2 · Base: spec aprovada em 29/11/2026
(`docs/spec/`) e handoff `docs/handoff/2026-11-29-etapa2-tech-lead.md`.

> **DOCUMENTO HISTÓRICO (aviso de 20/12/2026).** Foi escrito quando o sistema ia rodar num computador da
> academia. A decisão de stack vale (Opção A, ADR-0001), mas o resto mudou: o sistema roda na nuvem
> (Oracle, sem Docker). **Não usar como plano atual** estas partes, hoje DESCARTADAS ou trocadas:
>
> | Seção | O que era | Situação hoje |
> | --- | --- | --- |
> | 3.1 | Nome fixo `rosamaria.local`, mDNS, certificado próprio | Descartado (ADR-0003). HTTPS público pelo Caddy |
> | 3.3 | Armazenamento criptografado no celular | Trocado: sem criptografia do app, vale o bloqueio do celular (ADR-0002); digital em ADR-0009 |
> | 3.5 | Backup por Gmail | Descartado (ADR-0005, ADR-0010). Backup criptografado em outra hospedagem (ADR-0014) |
> | 3.6 | Atualização por pendrive | Descartado: o sistema é atualizado na nuvem (ADR-0013) |
> | Tabelas das opções A, B e C | Linhas de nome fixo, certificado, pendrive e rede local | Ignorar essas linhas |
>
> Planos atuais: ADR-0001 (stack, revisado), ADR-0002 (sincronização), ADR-0009 (digital), ADR-0012
> (login e senha), ADR-0013 (subida na Oracle), ADR-0014 (backup).

> **Para que serve este documento.** O Allan escolhe uma das opções abaixo (aprovação 2). Depois da
> escolha vêm o ADR, a estrutura de pastas, o contrato da API (`openapi.yaml`) e o modelo de dados.
> Nada disso foi escrito ainda.

## 1. Resumo em 5 linhas

1. Já existe um protótipo funcionando (RF-01 a RF-10) em **JavaScript**: React no navegador, Node.js +
   Express no computador e banco SQLite num arquivo. Ele não tem fila offline, login, backup nem
   atualização segura.
2. A parte do **celular** precisa rodar dentro do navegador (é um PWA). Navegador só roda JavaScript.
   Então, **em qualquer opção, o celular continua em JavaScript**. O que muda entre as opções é o
   computador (servidor) e quanto da sincronização vem pronto de uma biblioteca.
3. **Opção A**: manter tudo como está e escrever a sincronização nós mesmos, simples e explícita.
4. **Opção B**: manter o servidor e usar uma biblioteca pronta de sincronização offline (RxDB).
5. **Opção C**: reescrever o servidor em Python (FastAPI), mantendo o celular em JavaScript.
   **Recomendação: Opção A** (motivo na seção 7).

Custo mensal para a Rosa em **todas** as opções: ~~**R$ 0** (sem nuvem, sem hospedagem; Gmail gratuito;
roda no computador que já existe, com 4 GB de RAM — RNF-12).~~ *(Superado em 21/12/2026: hospedagem na Oracle e backup no Cloudflare R2, com custo baixo; ADR-0013 e ADR-0014.)*

## 2. O que existe hoje e o que falta

| Assunto | Hoje no protótipo | O que falta nesta rodada |
| --- | --- | --- |
| Celular sem o computador (RF-11) | Só mostra a última tela carregada; não salva nada offline | Cópia local da agenda e treinos + fila de pendências |
| Conflito (RF-12, RN-01) | Não existe | Detectar, aplicar a regra, guardar as duas versões |
| Acesso (RF-13) | Qualquer um na rede abre | Código, bloqueio, espera crescente, digital no celular |
| Dados no celular (RNF-SEG-03) | Cache do navegador, sem criptografia | Tudo criptografado |
| Exercício por exercício (RF-19) | Marca o treino inteiro (tabela `executions`) | Marcação por exercício |
| Backup (RF-14) | Não existe | E-mail diário criptografado |
| Atualização (RF-15) | `npm install` e `npm run build` na mão | Pacote no pendrive com conferência e volta automática |
| Endereço do celular | IP do computador (`https://192.168.x.x:3443`) | Nome fixo (por causa da digital e do IP que muda) |
| Certificado (`server/certs.js`) | CA própria limitada a `localhost` e IPs privados | Aceitar também o nome fixo |

## 3. Peças que valem para qualquer opção

Estas decisões não dependem da linguagem do servidor, porque são sobre o celular, a rede ou o
formato dos arquivos. Cada opção, na seção 4, diz **como** implementa cada uma.

### 3.1 Nome fixo do computador na rede (digital e IP que muda) — DESCARTADO

*Revisado em 20/12/2026: sistema na nuvem, sem rede local nem nome da rede (ADR-0003 descartado). O texto abaixo é histórico.*


**Por que precisa.** A digital no navegador (WebAuthn) só funciona com um **nome** (ex.:
`rosamaria.local`), nunca com um IP. E tem um segundo motivo, tão importante quanto: o navegador guarda
os dados do app **separados por endereço**. Se o app foi instalado em `https://192.168.0.10:3443` e o
IP do computador muda, para o celular é outro site: a fila de pendências e a digital ficam presas no
endereço antigo. Com um nome fixo, o endereço do app nunca muda; só o IP "por trás" do nome muda.
Isso também resolve o CA-16.1 (computador mudou de endereço).

| Caminho | Como funciona | A favor | Contra |
| --- | --- | --- | --- |
| **mDNS `rosamaria.local`** | O próprio sistema "anuncia" na rede: "rosamaria.local sou eu". iPhone, Windows e Android recentes entendem | Não depende do roteador; anda junto com o notebook; o IP pode mudar à vontade | Android antigo (10 e 11) pode não reconhecer nomes `.local` no Chrome; alguns roteadores bloqueiam esse anúncio; o firewall do Windows precisa liberar a porta UDP 5353 |
| **DNS do roteador `rosamaria.home.arpa`** | Cadastra-se o nome no roteador, junto com a reserva de IP (`.home.arpa` é o final oficial para redes de casa) | Funciona em qualquer celular | Nem todo roteador de operadora tem essa função; só vale na rede do estúdio |
| IP fixo por reserva, sem nome | Roteador sempre dá o mesmo IP ao computador | Simples | **Não resolve a digital** (WebAuthn recusa IP) |
| Serviço público tipo `nip.io` | Nome na internet apontando para IP local | Funciona em qualquer celular | Usa serviço externo e internet: viola "sem nuvem" (RNF-15). **Descartado** |

**Proposta (igual nas três opções):** colocar **os dois nomes** no certificado desde já e escolher, na
instalação, **um** deles como endereço do app no celular da Rosa: `rosamaria.local` se o celular dela
abrir esse nome; senão, `rosamaria.home.arpa` pelo roteador. A reserva de IP no roteador continua no
passo a passo do Allan como apoio. O código de acesso sempre funciona como alternativa à digital
(CA-13.7).

**Impacto em `server/certs.js`:**

- `PERMITTED_DNS` passa de `['localhost']` para `['localhost', 'rosamaria.local', 'rosamaria.home.arpa']`.
  A restrição de nomes da CA continua: ela só assina esses nomes exatos (e subnomes deles) e IPs
  privados. Continua sem servir para imitar banco ou e-mail da internet (RNF-SEG-06 mantido).
- O certificado do servidor ganha os dois nomes na lista de endereços (`subjectAltName`).
- `ensureCa` hoje só refaz a CA quando ela não tem restrição nenhuma. Precisa refazer também quando a
  lista permitida mudou. **Consequência:** a Rosa reinstala o certificado no celular **uma vez**, na
  instalação desta versão, e reinstala o app pelo endereço novo. Como hoje não há pendências guardadas
  no celular, não se perde nada. Depois disso, a CA não muda mais.
- O teste de RNF-SEG-06 precisa ganhar casos novos (aceita `rosamaria.local`, recusa `google.com`).
  Esse teste é do QA (etapa 4), não meu.

### 3.2 Sincronização offline (RF-11, RF-12, RN-01, RN-02, RN-03, RNF-04, RNF-05, RNF-08)

Explicado como funciona, sem código:

- **O que o celular guarda:** agenda e treinos dos próximos 14 dias e presenças/treinos dos últimos
  30 dias (RNF-09), num banco do próprio navegador (IndexedDB), criptografado (3.3).
- **Fila de pendências:** cada toque da Rosa (presença, falta, exercício feito, desfazer, avaliação
  nova) vira uma "pendência" gravada no celular **antes** de aparecer o ✓ na tela. Se o celular fechar
  o app na hora seguinte, a pendência já está gravada (RNF-04). Pendência não vence (RN-03).
- **Identificadores (IDs):** cada pendência e cada registro **criado** no celular (exercício marcado,
  avaliação) recebe um identificador único gerado no próprio celular (UUID, 36 caracteres, sem chance
  prática de repetir). O computador anota os IDs que já recebeu: se a mesma pendência chegar duas vezes
  (Wi-Fi caiu antes da resposta), ele responde "já tenho" e **não grava em dobro** (RNF-05). As tabelas
  atuais continuam com seus números; só ganham uma coluna `uid` onde o celular cria registros.
- **Quando envia:** ao abrir o app, ao voltar para ele, quando a rede volta e a cada ~30 s enquanto
  está aberto. Envia em lotes, cada lote numa única transação do banco (RNF-08: 500 em até 30 s;
  RNF-10: nunca pela metade). **Limite do iPhone:** o Safari não deixa o app enviar nada fechado. As
  pendências sobem quando a Rosa abrir o app perto do computador, sem ela apertar nada (CA-11.3).
- **Ordem:** primeiro envia a fila, depois baixa a agenda nova. Assim a cópia baixada nunca apaga uma
  marcação que ainda não subiu.
- **Conflito (RN-01):** cada marcação no computador tem um número de versão. A pendência leva a versão
  que o celular viu. Se o computador mudou a mesma marcação depois disso, é conflito: vale a de
  data/hora mais recente, a outra vai para uma tabela de conflitos com valor, onde e quando, e o
  registro fica sinalizado até a Rosa conferir (RF-12). São gravadas as duas horas: a do aparelho que
  alterou e a da chegada no computador.
- **Exceção da falta remarcada (RN-01):** se no computador a marcação é "falta" **e já existe a
  remarcação ligada a ela** (o banco já guarda essa ligação em `origin_appointment_id`), a presença
  vinda do celular **não vence**, independentemente da hora: vale a falta com a remarcação e a presença
  vai para o aviso de conflito.
- **Bloqueio do que só o computador faz (CA-11.5):** sem conexão, os botões de cadastro, remarcação e
  programação mostram "isso precisa do computador".

### 3.3 Armazenamento criptografado no celular (RNF-SEG-03) e digital (CA-13.7)

*Revisado em 20/12/2026: a criptografia no app não se aplica (decisão do Allan; ADR-0002 §10). A proteção é a tela de bloqueio do aparelho, e o iPhone tem a mesma proteção que o Android. A solução de trava no iPhone está **a decidir**. O texto abaixo é histórico.*


- O navegador já traz criptografia pronta (**Web Crypto**), sem biblioteca: AES-GCM, padrão de mercado.
- O celular sorteia uma **chave de dados**. Ela fica guardada "trancada" por outra chave que sai do
  código de acesso (derivação lenta, PBKDF2, para dificultar tentativa e erro). Sem o código, os dados
  são ilegíveis.
- A conferência do código no celular é offline (CA-13.3) e a contagem de erros fica gravada, não zera
  ao recarregar (RNF-SEG-02).
- Troca de código (CA-13.8): o celular continua abrindo com o código antigo até a próxima
  sincronização; aí pede o novo uma vez e retranca a chave.
- **Ponto que precisa de decisão (ver perguntas):** a digital do navegador (WebAuthn) diz "é a dona do
  celular", mas no iPhone com iOS 16.4 ela **não consegue gerar uma chave** para abrir os dados (o
  recurso que faz isso, chamado PRF, só existe no iOS 18 e no Chrome Android recente). Então, para a
  digital abrir o app **sem o código**, a chave de dados precisa ficar guardada no celular de um jeito
  que não pode ser copiado para fora do navegador, mas que não depende do código. A proteção passa a
  ser: bloqueio de tela do celular + isolamento do navegador + digital. Onde o PRF existir, usamos ele
  e a digital passa a abrir os dados de verdade.
- **Risco honesto:** um código de 6 números tem 1 milhão de combinações. A espera crescente (RN-04)
  protege a tela, mas quem copiar o armazenamento de um celular roubado e desbloqueado poderia testar
  as combinações num computador. A criptografia protege bem contra o uso casual (alguém pegando o
  celular), não contra perícia. Isso vale para as três opções.
- Para o iPhone não apagar os dados: pedir armazenamento persistente (`navigator.storage.persist()`) e
  usar o app instalado na tela inicial (já previsto em `riscos-e-mvp.md`).

### 3.4 Marcação por exercício (RF-19, RN-12)

- Nova tabela de marcações por exercício: um registro por exercício marcado, com UUID (criado no
  celular), data, hora, aluno, atendimento, treino, exercício e a **fotografia da prescrição daquele
  exercício** (séries, repetições, carga) (CA-19.3, RN-E5).
- Desmarcar não apaga: grava "desfeito" com data e hora (RN-E5, RN-E6).
- "Treino realizado" passa a ser **calculado**: todos os exercícios do treino marcados naquele
  atendimento (RN-12). O selo "1/2 exercícios" sai da mesma conta (CA-19.4). A regra fica em
  `shared/domain/`, para o celular mostrar o andamento offline.
- O histórico antigo da tabela `executions` (treino inteiro) é mantido e continua aparecendo como
  antes. Não se converte dado antigo.
- Conflito de exercício segue a mesma regra de 3.2.

### 3.5 Backup por Gmail (RF-14, RN-07, RN-08, RNF-SEG-04, RNF-SEG-05)

- **Envio:** pelo servidor de e-mail do Gmail (SMTP), com uma **senha de app** do Google. Para existir
  senha de app, a conta de backup precisa ter a verificação em duas etapas ligada (passo do Allan na
  instalação). OAuth do Google seria mais "moderno", mas exige projeto no Google Cloud e renovação de
  autorização: complexo demais para este caso.
- **Arquivo:** cópia consistente do banco feita com o sistema ligado (SQLite `VACUUM INTO`), sem fotos,
  compactada e criptografada (AES-256-GCM) com chave derivada do código de recuperação (scrypt). Formato
  próprio, extensão `.rmbackup`. **Não** usar ZIP com senha: o Gmail costuma bloquear anexos
  compactados criptografados. Tamanho esperado: poucos MB (limite do Gmail: 25 MB).
- **Horário e computador desligado (CA-14.3):** o sistema confere a cada poucos minutos "já houve
  backup bom hoje depois do horário escolhido?". Se não, faz. Não precisa de Agendador do Windows.
- **Alerta (RN-08):** falhou uma vez, aparece o alerta com código `BKP-` e só some com um backup bom.
- **Senha do e-mail (RNF-SEG-05):** num arquivo fora do Git, dentro da pasta de dados, com permissão do
  Windows só para a conta que roda o sistema (`icacls`).
- **Restauração (CA-14.6):** tela no computador novo: escolher o arquivo e digitar o código de
  recuperação.
- **Risco:** o Google pode endurecer as regras de senha de app no futuro. Plano: alerta `BKP-` na
  primeira falha e teste de envio nas Configurações (já na spec).

### 3.6 Atualização por pendrive (RF-15, RNF-11, RNF-SEG-07)

**O que vai no pendrive** (uma pasta comum, sem ZIP, para o Allan conseguir olhar):

```
RosaMaria-atualizacao-1.3.0\
  app\              sistema pronto: servidor, telas já compiladas e bibliotecas (sem precisar de internet)
  runtime\          motor da linguagem em versão portátil (Node ou Python), na versão testada
  manifesto.json    versão + lista de todos os arquivos com a "impressão digital" (SHA-256) de cada um
  manifesto.sig     assinatura digital (Ed25519) do manifesto, feita pelo Allan
  ATUALIZAR.cmd     dois cliques para começar
```

**Como fica no computador da Rosa:**

```
C:\RosaMaria\
  versoes\1.2.0\  versoes\1.3.0\    cada versão na sua pasta (mantém as 2 últimas)
  versao-atual.txt                  qual versão o atalho abre
  dados\                            banco, fotos, certificados, configurações: NUNCA dentro de versoes\
  copias\                           cópia dos dados feita antes de cada atualização
```

**Passos do atualizador:**

1. Confere a assinatura e a impressão digital de cada arquivo. Se algo não bate, para com `UPD-` e
   **nada foi alterado** (RNF-SEG-07, ameaça A7). A assinatura usa uma chave que só o Allan tem
   (guardada no gerenciador de senhas, nunca no Git); o sistema instalado só tem a parte pública.
2. Copia a versão nova para `versoes\1.3.0\` (a antiga continua intacta).
3. Para o sistema e faz a cópia do banco e das configurações em `copias\` (CA-15.1).
4. Liga a versão nova, que aplica as mudanças do banco (migrations).
5. Pergunta ao sistema novo "você está bem e qual sua versão?" (`/api/health`) por até 60 s.
6. Deu certo: grava `versao-atual.txt` e mostra "Versão 1.3.0 instalada" (CA-15.4).
   Falhou em qualquer passo: para, devolve a cópia do banco, volta `versao-atual.txt` para a anterior e
   liga a versão antiga (CA-15.3).

O celular recebe a versão nova sozinho na próxima conexão (o service worker do PWA já faz isso,
CA-15.5). Cuidado obrigatório: a versão nova do servidor precisa aceitar pendências no formato da
versão anterior, porque o celular pode ter fila antiga guardada.

## 4. As opções

### Opção A: "Manter o que existe" — Node.js + Express + SQLite + React/PWA, sincronização própria

**O que é, em uma frase:** é o protótipo atual, acrescido das peças novas, tudo em uma só linguagem
(JavaScript) do celular ao computador.

- **Node.js**: o programa que roda JavaScript fora do navegador. É ele que liga o "servidor" no
  computador da Rosa.
- **Express**: biblioteca pequena que recebe os pedidos do celular e do computador ("marque presença",
  "me dê a agenda") e chama a regra certa.
- **SQLite**: o banco de dados é **um arquivo** (`dados\rosamaria.db`). Não tem programa separado para
  instalar. Usamos o SQLite que já vem dentro do Node (`node:sqlite`).
- **React + Vite + PWA**: as telas. O PWA é o que permite instalar no celular como aplicativo.
- **Dexie** (nova): deixa fácil guardar dados no banco do navegador do celular (IndexedDB).

| Critério | Avaliação |
| --- | --- |
| Custo no computador do cliente | Servidor usa ~70 a 120 MB de RAM e quase nada de CPU parado; cabe folgado em 4 GB (RNF-12). Disco: ~100 MB por versão com o Node portátil. **R$ 0/mês** |
| Facilidade de achar ajuda | Muito alta. JavaScript, Node, Express e React estão entre as tecnologias mais usadas do mundo; muito conteúdo em português e muitos freelancers |
| Dificuldade de aprender (para o Allan) | **Baixa a média.** Uma linguagem só; o projeto já existe, tem testes e o Allan já instala e roda. O difícil é a sincronização, mas ela fica escrita às claras, em arquivos pequenos |
| Tempo para entregar este projeto | **O menor das três.** Reaproveita RF-01 a RF-10, os testes e as regras em `shared/domain/` |
| Pontos fortes para este projeto | As regras de `shared/domain/` (horário atual RN-E7, andamento do treino RN-12, capacidade RN-E1) rodam **no celular offline e no servidor, com o mesmo código** (RF-11, RF-19). Nenhuma dependência nativa: instalar é copiar pasta (RF-15). Criptografia, assinatura e compactação já vêm no Node e no navegador |
| Pontos fracos e riscos | (1) A sincronização é escrita por nós: é o ponto de maior risco (já previsto em `riscos-e-mvp.md`); plano: testes de rede antes do código (RNF-05) e protocolo pequeno (3.2). (2) `node:sqlite` é recente no Node; plano: fixar a versão do Node no pacote do pendrive e manter todo acesso ao banco em `server/db.js`, para trocar por `better-sqlite3` se preciso. (3) Riscos comuns de 3.1 e 3.3 |

**Como a Opção A cobre cada item:**

| Item | Como |
| --- | --- |
| Sincronização offline | Fila própria no IndexedDB (Dexie), UUID com `crypto.randomUUID()` do navegador, endpoint de lote no Express, versão por registro e tabela de conflitos no SQLite, exceção da falta remarcada pela ligação `origin_appointment_id` (3.2) |
| Criptografia no celular | Web Crypto do navegador (AES-GCM + PBKDF2), sem biblioteca; digital por WebAuthn, com PRF onde existir (3.3) |
| Marcação por exercício | Tabela nova + regra em `shared/domain/` usada no celular e no servidor (3.4) |
| Nome fixo + certificado | Anúncio mDNS com a biblioteca `multicast-dns` (pequena, popular); `certs.js` ganha os dois nomes e refaz a CA uma vez (3.1) |
| Backup por Gmail | `nodemailer` (a biblioteca de e-mail mais usada no Node); criptografia, scrypt e compactação do próprio Node (3.5) |
| Pendrive | Atualizador em Node (`node:crypto` confere SHA-256 e assinatura Ed25519, já testado nesta máquina) chamado por `ATUALIZAR.cmd`; Node portátil dentro do pacote (3.6) |

**Dependências novas:** `dexie`, `nodemailer`, `multicast-dns`. Só três, todas populares e mantidas.

**Quando eu escolheria esta:** quando o prazo e o custo importam e já existe um sistema funcionando e
testado na mesma linguagem. É o caso aqui.

---

### Opção B: "Sincronização pronta" — Node.js + Express + SQLite + React/PWA + RxDB

**O que é, em uma frase:** o mesmo servidor da Opção A, mas o celular usa uma biblioteca grande de
banco offline com sincronização embutida, em vez da fila escrita por nós.

- Node, Express, SQLite, React e PWA: iguais à Opção A.
- **RxDB**: biblioteca que guarda os dados no celular e já sabe trocar dados com um servidor, detectar
  conflito e reenviar o que falhou. Nós escrevemos os "pontos de troca" no servidor no formato que ela
  exige e uma função que decide os conflitos.

| Critério | Avaliação |
| --- | --- |
| Custo no computador do cliente | Servidor igual à A (~70 a 120 MB). No **celular**, o app fica mais pesado (a biblioteca é grande), o que pesa no limite de 2 s do celular de 2 GB (RNF-07; nota de 29/11/2026: o requisito virou 3 s contando o desbloqueio, ADR-0009). **R$ 0/mês**, a menos que se compre o plano pago do RxDB (ver riscos) |
| Facilidade de achar ajuda | Média a baixa. Comunidade bem menor, quase tudo em inglês, poucos freelancers na região conhecem |
| Dificuldade de aprender (para o Allan) | **Alta.** Muita coisa acontece "por dentro" da biblioteca; quando der problema (pendência que não sobe), achar a causa exige entender o protocolo dela |
| Tempo para entregar este projeto | Parecido com a A. Economiza parte do código da fila, mas gasta com esquemas, adaptação do servidor e aprendizado |
| Pontos fortes para este projeto | Reenvio, ordem e detecção de conflito já testados por muita gente (RF-11, RNF-05). Tem função própria para decidir conflito, onde cabe a exceção de RN-01 |
| Pontos fracos e riscos | (1) A criptografia gratuita do RxDB usa a biblioteca `crypto-js`, que **foi descontinuada**; a versão com a criptografia do navegador é **paga** (plano premium, preço a conferir). Na prática faríamos a criptografia nós mesmos de qualquer jeito (RNF-SEG-03). (2) Exige ID em texto e marcação de "apagado" em **todas** as tabelas que vão para o celular (alunos, treinos, agenda), mudança maior no banco do que a A. (3) Versões novas do RxDB costumam quebrar compatibilidade. (4) Risco de recursos gratuitos passarem a pagos |

**Como a Opção B cobre cada item:**

| Item | Como |
| --- | --- |
| Sincronização offline | Replicação do RxDB (puxar com "ponto de parada", empurrar com estado anterior), servidor com 2 pontos de troca por tabela; UUID como ID principal das coleções; função de conflito com RN-01 e a exceção da falta remarcada; a tabela de conflitos para a Rosa conferir continua sendo nossa |
| Criptografia no celular | Plugin pago do RxDB **ou** criptografia própria com Web Crypto (como na A); digital igual à A |
| Marcação por exercício | Coleção nova no RxDB + tabela no SQLite; regra do andamento em `shared/domain/` |
| Nome fixo + certificado | Igual à A (`multicast-dns` + mudança em `certs.js`) |
| Backup por Gmail | Igual à A (`nodemailer`) |
| Pendrive | Igual à A |

**Dependências novas:** `rxdb` (+ `rxjs`, que ela exige), `nodemailer`, `multicast-dns`.

**Quando eu escolheria esta:** se o celular também precisasse **criar e editar cadastros** offline,
com muitas tabelas indo e voltando. Aqui o celular só marca presença, falta, exercício e avaliação
(RN-02); é pouco para justificar a biblioteca.

---

### Opção C: "Servidor em Python" — Python + FastAPI + SQLite no computador, React/PWA no celular

**O que é, em uma frase:** o servidor do computador é reescrito em Python; o celular e as telas
continuam em JavaScript (não há como ser diferente no navegador).

- **Python**: linguagem conhecida por ser fácil de ler, muito usada no ensino.
- **FastAPI**: biblioteca que recebe os pedidos do celular e chama a regra certa, e gera a documentação
  da API sozinha.
- **SQLite** pelo módulo `sqlite3`, que vem no Python há muitos anos (maduro).
- **`cryptography`**: biblioteca padrão de mercado para certificado, criptografia e assinatura.
- **`zeroconf`**: biblioteca que faz o anúncio `rosamaria.local`.
- Telas e celular: React, PWA e Dexie, **iguais à Opção A**.

| Critério | Avaliação |
| --- | --- |
| Custo no computador do cliente | Servidor ~60 a 100 MB de RAM; cabe em 4 GB. Disco: Python portátil + bibliotecas, ~60 a 100 MB por versão. **R$ 0/mês** |
| Facilidade de achar ajuda | Muito alta para Python e FastAPI, com muito conteúdo em português |
| Dificuldade de aprender (para o Allan) | **Média.** Python é mais fácil de ler, mas o projeto passa a ter **duas linguagens** (Python no computador, JavaScript no celular), e o Allan precisa aprender as duas |
| Tempo para entregar este projeto | **O maior.** Reescrever ~1.100 linhas de serviços do servidor e os testes de `tests/services.test.js` antes de começar o que é novo. Estimo 2 a 4 semanas a mais que a A |
| Pontos fortes para este projeto | E-mail (`smtplib`) e SQLite vêm no próprio Python, sem biblioteca (RF-14). `cryptography` monta a restrição de nomes do certificado de forma oficial, sem montar ASN.1 à mão como hoje |
| Pontos fracos e riscos | (1) **Regra duplicada:** horário atual (RN-E7), andamento do treino (RN-12) e capacidade (RN-E1) precisam existir em JavaScript no celular offline **e** em Python no servidor; duas cópias podem divergir. (2) Reescrita traz risco de quebrar o que já funciona (RF-01 a RF-10). (3) Python no Windows sem internet exige montar o pacote com as bibliotecas já baixadas, inclusive uma compilada (`pydantic-core`) |

**Como a Opção C cobre cada item:**

| Item | Como |
| --- | --- |
| Sincronização offline | Celular igual à A (Dexie, UUID, fila); servidor em FastAPI com o mesmo protocolo de 3.2, versão por registro, tabela de conflitos e exceção da falta remarcada |
| Criptografia no celular | Igual à A (Web Crypto e WebAuthn, no navegador) |
| Marcação por exercício | Tabela nova; regra do andamento escrita **duas vezes** (JS no celular, Python no servidor) |
| Nome fixo + certificado | `zeroconf` anuncia `rosamaria.local`; `certs.js` reescrito em Python com `cryptography`, com os dois nomes |
| Backup por Gmail | `smtplib` do Python + AES-GCM e scrypt da `cryptography` |
| Pendrive | Atualizador em Python; Python portátil ("embeddable") dentro do pacote; assinatura Ed25519 com `cryptography` |

**Dependências novas:** `fastapi`, `uvicorn`, `cryptography`, `zeroconf` no servidor; `dexie` no
celular. Sai todo o servidor Node atual.

**Quando eu escolheria esta:** num projeto novo, do zero, em que o servidor tivesse muita regra que o
celular não usa. Aqui o protótipo já existe e boa parte da regra precisa rodar no celular.

## 5. Comparação lado a lado

| | A: manter + sync próprio | B: manter + RxDB | C: servidor em Python |
| --- | --- | --- | --- |
| Custo mensal | R$ 0 | R$ 0 (ou plano pago do RxDB) | R$ 0 |
| RAM no computador | ~70 a 120 MB | ~70 a 120 MB | ~60 a 100 MB |
| Peso no celular de 2 GB | Leve | Mais pesado | Leve |
| Linguagens para o Allan | 1 | 1 | 2 |
| Dificuldade | Baixa a média | Alta | Média |
| Tempo | Menor | Parecido com A | Maior (+2 a 4 semanas) |
| Reaproveita o protótipo | Tudo | Tudo no servidor; celular muda mais | Só as telas |
| Regra de negócio duplicada | Não | Não | Sim |
| Maior risco | Sync escrito por nós | Biblioteca opaca, criptografia paga ou descontinuada | Reescrita e regra duplicada |

## 6. Consideradas e descartadas

| Alternativa | Por que não |
| --- | --- |
| Firebase, Supabase ou outra nuvem | Proibido: só rede local, sem custo recorrente, dado de cliente fora da nuvem |
| App nativo (Flutter, React Native, Capacitor) | Resolveria digital e envio em segundo plano, mas no iPhone exige conta Apple de desenvolvedor (paga, anual) e distribuição pela loja ou perfil empresarial. Custo e burocracia |
| PouchDB + CouchDB | Exige instalar o CouchDB (outro programa, mais pesado) no notebook; o servidor em Node para isso está pouco mantido |
| PostgreSQL ou MySQL | Programa separado rodando o tempo todo, mais memória e mais coisa para atualizar. Uma usuária só: SQLite basta |
| Docker | Proibido no estúdio (decisão já tomada) |

## 7. Recomendação

**Opção A.** O protótipo já cobre RF-01 a RF-10 com testes, e a parte mais delicada desta rodada (o
celular offline) obrigatoriamente fica em JavaScript; manter o servidor na mesma linguagem deixa a
mesma regra rodando no celular e no computador, sem cópia. A sincronização que o projeto precisa é
pequena (o celular só marca presença, falta, exercício e avaliação), então escrevê-la às claras, com
testes de rede antes do código, é mais seguro e mais fácil de manter para um júnior do que adotar uma
biblioteca grande. São só três dependências novas, populares e gratuitas, e o custo mensal continua
zero.

## 8. O que precisa ser testado antes de fechar o ADR

Independe da opção; é rápido e não instala nada no estúdio:

1. ~~No **celular real da Rosa**: abrir um endereço `.local` de teste. Define `rosamaria.local` ou
   `rosamaria.home.arpa` (3.1).~~ *Não se faz mais (20/12/2026): sem nome fixo.*
2. **Marca e modelo do roteador** (já pedido no `riscos-e-mvp.md`): se aceita nome fixo (DNS local) e
   se deixa passar o anúncio mDNS.
3. **Versão do iOS ou Android** do celular da Rosa: define se a digital consegue abrir os dados de
   verdade (PRF) ou se fica só como "porteiro" (3.3).

## 9. Perguntas para o Allan (o Engenheiro de Software leva)

1. **Qual opção: A, B ou C?** (Recomendo A.)
2. *(Respondida em 20/12/2026: sem criptografia no app; a proteção é a tela de bloqueio do aparelho. A solução de trava no iPhone segue a decidir.)* **Digital e criptografia (3.3):** no iPhone com iOS abaixo do 18, para a digital abrir o app sem
   digitar o código, a chave dos dados fica no celular protegida pelo bloqueio de tela do aparelho, e
   não pelo código. Isso é aceitável? A alternativa é: nesses aparelhos, a digital só funciona depois de
   digitar o código uma vez por dia (ou a cada abertura). Isso mexe na leitura de RNF-SEG-03 e CA-13.7,
   então é decisão do Allan, não minha.
3. ~~**Reinstalar o certificado no celular uma vez** (3.1) na entrega desta versão: ok?~~ *Não se aplica (20/12/2026): sem certificado local.*
4. **Banco no computador:** a spec pede criptografia só no celular (RNF-SEG-03). *(Revisado em 20/12/2026: sem criptografia no app; ver §3.3.)* O notebook do Léo sai
   do estúdio (ameaça A3). Ligar a criptografia de disco do Windows (BitLocker ou "criptografia do
   dispositivo") entra no passo a passo de instalação do Allan, fora do sistema? Não muda nenhum
   requisito; só pergunto se ele quer incluir.
