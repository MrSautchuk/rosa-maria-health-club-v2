# ADR-0004: Código de acesso, sessões, aparelhos, criptografia no celular e digital

**Status:** SUPERADO em 19/12/2026 pelo ADR-0012 (login e senha) e pela revisão do ADR-0002 (sem criptografia no app) · *Revisado em 20/12/2026: sem nome fixo (ADR-0003 descartado), sem código de acesso no celular e sem criptografia no app (decisão do Allan). Os trechos riscados abaixo são histórico.*
29/11/2026, depois da aprovação 3 · **Data:** 29/11/2026 · **Requisitos:** RF-13 (CA-13.1 a 13.8), RN-04, RN-05,
RN-11, RNF-SEG-01, RNF-SEG-02, RNF-SEG-03, RNF-SEG-05 · **Cards:** #27, #28, #32

## Contexto

Só a Rosa usa o sistema, no computador e no celular. O celular precisa abrir e conferir o código sem o
computador (CA-13.3), guardar tudo criptografado (RNF-SEG-03) e desbloquear pela digital (CA-13.7).
No iPhone com iOS abaixo do 18 a digital do navegador não gera chave (sem extensão PRF); o Allan
decidiu que nesses aparelhos a chave pode ficar protegida pelo bloqueio de tela do celular
(RNF-SEG-03 atualizado em 29/11/2026).

## Decisão

### 1. Códigos (servidor)

- Gerados no servidor com `crypto.randomInt` nos formatos de RN-05; regras e formatos em
  `shared/domain/access-code.js`.
- Guardados **só como resumo** `scrypt` com sal (RNF-SEG-05), na tabela `auth_state` (uma linha).
- `access_code_version` sobe a cada troca de código (CA-13.5, CA-13.6, CA-13.8).
- Configuração inicial (`POST /api/auth/setup`) e recuperação (`POST /api/auth/recover`) **só no
  computador** (conexão loopback).

### 2. Tentativas (RN-04, RNF-SEG-02)

- Servidor: tabela `auth_lockout` (contagem e "bloqueado até"), persistida no banco; recarregar a
  página não zera. Um contador para o código de acesso e outro para o de recuperação.
- Celular: o mesmo cálculo (`shared/domain/access-code.js`), com a contagem gravada no IndexedDB.
- 5 erros livres; da 6ª em diante 30 s, dobrando, até 15 min. Acertar zera.
- Risco aceito: alguém na rede pode provocar a espera de propósito e atrasar a Rosa em até 15 min.

### 3. Sessão no computador

- `POST /api/auth/unlock` com o código → cookie `rm_session` (aleatório, `HttpOnly`,
  `SameSite=Strict`, `Secure` no HTTPS). No banco fica só o resumo SHA-256 do token (`sessions`).
- Bloqueia após **15 min sem uso** (RN-11): o servidor confere `last_seen_at` a cada pedido; a tela
  também bloqueia sozinha no mesmo tempo.
- Sem sessão válida, toda rota de dados responde 401 com código `AUTH-` (RNF-SEG-01). Livres: `GET
  /api/health`, `GET /api/auth/status`, `POST /api/auth/unlock`, `/certificado.crt` e os arquivos das
  telas (sem dado de aluno).

### 4. Aparelho (celular)

- Na primeira vez, com a sessão aberta pelo código, o celular se registra (`POST /api/devices`) e
  recebe `device_id` + `device_token`. No banco fica só o resumo do token (`devices`). O nome do
  aparelho é automático ("Android" ou "iPhone") e renomeável no computador (ADR-0011).
- O celular manda `Authorization: Bearer <device_token>` em todos os pedidos. O token só fica
  disponível depois do desbloqueio local ~~(fica dentro do armazenamento criptografado)~~ *(revisado: sem criptografia no app; o token fica no armazenamento do navegador, protegido pela tela do aparelho)*.
- O computador lista e pode **revogar** aparelhos (celular perdido, ameaça A2): o token para de valer
  na hora.
- ~~Troca de código (CA-13.8): a resposta da sincronização traz `access_code_version`. Se mudou, o
  celular pede o código novo **uma vez**, confere com `POST /api/auth/verify` e retranca a chave. Até
  lá, o código antigo continua abrindo o celular.~~ *Superado em 20/12/2026 (ADR-0012): não há código a trocar. A sessão no celular é a aprovar.*

### 5. Criptografia no celular (RNF-SEG-03) — NÃO SE APLICA

*Revisado em 20/12/2026: decisão do Allan, o app não cifra dados no celular; a proteção é a tela de bloqueio do próprio aparelho (ADR-0002 §10). O conteúdo abaixo fica como histórico, riscado.*


- ~~Web Crypto do navegador, sem biblioteca. Uma **chave de dados** AES-GCM 256 sorteada no celular
  cifra cada registro guardado (cópia, fila, token).~~
- ~~A chave de dados fica guardada **trancada** (wrap) por:~~
  1. uma chave derivada do **código de acesso** (PBKDF2-SHA-256, sal próprio; iterações calibradas
     no aparelho entre 210 mil e 600 mil, ADR-0009 §1). O
     acerto do código é conferido pela própria abertura (a tag do AES-GCM falha se o código estiver
     errado). Não há resumo do código no celular.
  2. a **digital**, de um destes dois jeitos, decidido sozinho pelo app conforme o aparelho:
     - **Com PRF** (Android com Chrome recente, iOS 18+): a digital gera uma chave (WebAuthn PRF) que
       tranca outra cópia da chave de dados. A digital abre os dados de verdade.
     - **Sem PRF** (iOS 16.4 a 17): uma cópia da chave de dados fica guardada como `CryptoKey`
       **não exportável** no IndexedDB; a digital (WebAuthn com verificação do usuário) é o porteiro.
       A proteção real é o bloqueio de tela do celular + isolamento do navegador (decisão do Allan).
- ~~A digital não fala com o servidor: é tudo local, funciona offline. Exige nome fixo (ADR-0003); no
  último recurso (IP), só o código.~~ *Nome fixo e IP superados (ADR-0003 descartado).*
- Bloqueio (RN-11, CA-13.2 revisado): o celular esquece a chave de dados da memória **na hora** em que
  o app é fechado, vai para segundo plano ou a tela do aparelho é bloqueada, e após 5 min sem toque
  (aviso 30 s antes). Detalhes no ADR-0009 §3.
- ~~`navigator.storage.persist()` pedido na configuração, para o iPhone não apagar os dados.~~ *Pedido de persistência: a decidir com a solução de trava do iPhone.*

### 6. O que fica em texto puro no celular — NÃO SE APLICA

*Revisado em 20/12/2026: nada é cifrado no celular, então não há o que deixar em texto puro. Texto abaixo é histórico.*


~~Só o necessário para abrir: sal, número de iterações (`kdf_iterations`), chaves trancadas, ID da
credencial da digital, contagem de tentativas e versão do formato. O número de pendências também fica cifrado: a central de avisos do
celular (CA-17.1) só aparece depois do desbloqueio.~~

## Opções consideradas

| Opção | Por que não |
| --- | --- |
| Senha livre escolhida pela Rosa | Spec pede código gerado (RN-05) |
| Login com JWT | Sessão em banco é mais simples de revogar e de explicar |
| Digital só como porteiro em todos os aparelhos | Desperdiça o PRF onde ele existe |
| Biblioteca de criptografia (crypto-js etc.) | Web Crypto já faz, é nativa e mantida pelo navegador |

## Consequências

**Boas:** nada de código em texto puro; celular abre offline; celular perdido pode ser revogado.

**Ruins / riscos:**
- Código de 6 dígitos: quem copiar o armazenamento de um celular roubado **e desbloqueado** pode
  testar as combinações fora do celular. A criptografia protege contra uso casual, não contra perícia.
  Já informado na aprovação 2. *(Revisado em 20/12/2026: este risco não se aplica mais, pois não há código nem cifra no app.)*
- iOS abaixo do 18: a digital não abre os dados de verdade (decisão do Allan).
- PBKDF2 só pesa no desbloqueio **por código**; pela digital a abertura é imediata. RNF-07 passou a
  ser **3 s do toque no ícone até o atendimento, contando abertura e desbloqueio** (sem o tempo da
  Rosa). Com 600 mil fixas o código podia levar de 0,2 a 2 s conforme o processador; o ADR-0009
  calibra as iterações por aparelho (meta ~0,6 s) e define como medir.
