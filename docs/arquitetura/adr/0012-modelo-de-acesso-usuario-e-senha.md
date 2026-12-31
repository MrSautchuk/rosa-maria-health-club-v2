# ADR-0012: Modelo de acesso: usuário e senha com papéis

**Status:** ACEITO (opção A, decisão do Allan em 19/12/2026) · **Data da proposta:** 17/12/2026 ·
**Revisa:** ADR-0004 (código de acesso) e ADR-0009 (desbloqueio rápido) se a opção A ou C for escolhida ·
**Requisitos:** RF-13, RN-S4, RNF de segurança (senha)

## Contexto

Duas coisas andaram em caminhos diferentes:

- **O app já faz (17/12/2026):** login com usuário e senha (`POST /auth/login`), sessão no cookie
  `rm_session`, senha com regras (10 a 128 caracteres, com maiúscula e caractere especial, sem senha comum, diferente do usuário; ver "Regra de senha" abaixo), troca de senha
  obrigatória no primeiro acesso (`must_change_password`), três papéis (`personal`, `nutritionist`,
  `superuser`) conferidos por rota em `shared/domain/permissions.js`.
- **O contrato e os ADRs 0002 a 0011 planejam:** código de acesso no computador (`POST /auth/setup`,
  `/auth/unlock`, `/auth/access-code/rotate`, `/auth/recover`), token de aparelho no celular
  (`POST /devices`) e desbloqueio rápido. Essas rotas ainda não existem no app.

Os dois modelos não cabem juntos sem decisão: quem entra no computador, com que credencial, e o celular
usa o quê.

## Opções

### Opção A: usuário e senha com papéis (o que o app já faz)

- Computador e celular entram com usuário e senha; o celular guarda uma sessão própria (token de aparelho).
- Papéis dão o controle de quem vê o quê (a Rosa, uma nutricionista, o superuser de suporte).
- Custo: rever ADR-0004 e ADR-0009 (código de acesso sai do fluxo); rever as rotas `x-status: planejado`.
- Risco: digitar senha no celular a cada uso é mais lento; mitigação é o desbloqueio por PIN ou digital
  (ainda a decidir).

### Opção B: código de acesso (o que o contrato planeja)

- Um código curto no computador destrava a sessão; o celular usa token de aparelho e o código.
- Mais simples de digitar no atendimento; não separa pessoas (um código para o estúdio).
- Custo: sem papéis por pessoa; a parte de papéis (`role_code`) vira só texto. Remover login por senha
  e as regras de senha que já estão no código.

### Opção C: híbrido

- Usuário e senha para entrar no computador (com papéis); código ou PIN curto para o celular, com token
  de aparelho (como no ADR-0009).
- Mais peças para o Allan (que está aprendendo) manter; ganha o melhor dos dois, mas com mais código.

## Decisão

**Opção A: usuário e senha com papéis (`personal`, `nutritionist`, `superuser`).** O código de acesso dos ADRs 0004 e
0009 está abandonado (card #27).

- Rotas de código (`/auth/setup`, `/auth/unlock`, `/auth/lock`, `/auth/verify`, `/auth/status`,
  `/auth/access-code/rotate`, `/auth/recover`) saíram de `docs/arquitetura/openapi.yaml`.
- Senha provisória gerada pelo sistema, mostrada uma vez e trocada no primeiro acesso (AUTH-307).
- **Regra de senha (decisão do Allan, 31/12/2026):** mínimo de 10 caracteres, máximo de 128, pelo menos
  uma letra **maiúscula** e pelo menos um **caractere especial** (qualquer caractere que não seja letra
  nem número; espaço não conta; letra acentuada conta como letra). Continuam: não ser senha comum e não ser
  igual ao nome de usuário. A ordem de conferência e as mensagens estão em
  `shared/domain/regra-de-senha.js` (função `findPasswordProblem`, usada pelo servidor e pelo navegador).
  Vale só ao **criar ou trocar** senha: o login não muda, e quem já tem senha antiga continua entrando.
  A senha provisória (16 caracteres com hífens) e a senha da conta inicial (20 caracteres) sempre atendem
  à regra: o hífen dos grupos já é caractere especial, e a senha da conta inicial traz um símbolo explícito.
- Desbloqueio rápido do celular (PIN/digital, card #32) fica para um ADR curto quando o celular for tratado.
- Duração do acesso por senha: **30 dias contados desde o login**, sem renovar com o uso (decisão do Allan,
  21/12/2026). Depois disso a senha volta a ser pedida. Constante única: `shared/domain/session.js`. O token do
  aparelho não vence por tempo: só por revogação.
- A recuperação de senha passa pelo painel do superuser (`docs/spec/painel-administrativo.md`).

## Consequências

- Se A: ADR-0004 §1-§3 e ADR-0009 viram "revisados"; o contrato troca as rotas de código por login do
  celular; abrir um ADR curto para o desbloqueio por PIN, se for o caso.
- Se B: remover `POST /auth/login`, `role_code` e as regras de troca de senha; abrir ADR de migração dos
  usuários já criados.
- Se C: contrato ganha as duas famílias de rota; Allan aprova o fluxo do celular antes da etapa 3.

## Perguntas para o Allan

1. Quem entra no computador: só com usuário e senha, ou com código?
2. O celular pede senha de novo a cada uso, ou usa PIN/digital depois do primeiro login?
3. A nutricionista e o superuser (suporte) precisam de login próprio agora?
