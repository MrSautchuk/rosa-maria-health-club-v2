# ADR-0010: Senha do e-mail do backup só com o código de recuperação

**Status:** DESCARTADO em 20/12/2026 (não há backup por e-mail nem código de recuperação) · **Data:** 29/11/2026 · **Requisitos:** RF-14, RNF-SEG-05, RN-04, RNF-SEG-02 ·
**Card:** #35 · **Revisa:** ADR-0005 §3 (como a API recebe a senha) · **Base:**
`docs/design/pacote-front.md` W12b e §10 (G3), textos T-12.19 a T-12.22

## Contexto

Na aprovação 3 o Allan decidiu que só ele troca a senha do e-mail de backup (senha de app do Google).
A tela de Backup mostra "Senha do e-mail ✓ Configurada pelo Allan · Trocar"; o "Trocar" pede primeiro o
código de recuperação (que só o Allan tem) e depois a senha nova. Errar o código conta na mesma espera
crescente de RN-04.

No contrato anterior a senha ia no `PUT /backup/settings`, que só exige a sessão aberta pelo código de
acesso, o que a Rosa tem. Isso deixava a Rosa (ou quem estivesse com o computador destravado) trocar a
senha.

## Decisão

1. **Rota própria:** `POST /api/backup/password`, só no computador (`x-local-only`) e só com a sessão do
   computador (cookie `rm_session`; token de celular recebe 401).
   - Corpo: `recovery_code` (obrigatório) e `app_password` (opcional).
   - **Passo 1 do diálogo:** manda só `recovery_code`. O servidor confere e não muda nada. Assim o erro
     T-12.20 e a espera aparecem no passo 1, como no desenho.
   - **Passo 2:** manda `recovery_code` de novo + `app_password`. O servidor confere de novo e grava. O
     front guarda o código só na memória do diálogo e esquece ao fechar.
   - Resposta 200: `BackupStatus` (com `app_password_configured`). Erros: 401 código errado (`AUTH-`,
     `failures`), 429 espera (`Retry-After`), 422 senha que não tem 16 letras depois de tirar os espaços.
2. **Mesmo contador:** usa `auth_lockout` com `scope = 'recovery'`, o mesmo de `POST /auth/recover` e de
   `POST /backup/restore`. Errar em qualquer um conta para todos; acertar zera.
3. **`PUT /backup/settings` deixa de aceitar a senha:** só e-mail e horário. Campo a mais no corpo
   (inclusive `app_password`) responde 422, para ninguém contornar a regra sem querer.
4. **Primeira vez é igual à troca:** na instalação o Allan grava a senha pela mesma rota, com o código de
   recuperação que acabou de receber. Não existe outro caminho.
5. Onde a senha fica não muda (ADR-0005 §3): `dados\segredos\email.json`, fora do banco e do Git, legível
   só pela conta do Windows que roda o sistema; nunca volta numa resposta e nunca vai para o log.

## Opções consideradas

| Opção | Por que não |
| --- | --- |
| `recovery_code` obrigatório dentro do `PUT /backup/settings` quando vier senha | Mistura duas permissões numa rota; o passo 1 não teria como conferir o código sozinho |
| Passo 1 devolve um "ticket" temporário para o passo 2 | Mais um segredo guardado na memória do servidor, com prazo e limpeza; mandar o código duas vezes é mais simples e não abre brecha (cada tentativa conta no mesmo limite) |
| Exigir o código de acesso em vez do de recuperação | A Rosa tem o código de acesso; não atende à decisão do Allan |

## Consequências

**Boas:** só quem tem o código de recuperação troca a senha; um contador só para o código de
recuperação, como já era para recuperar acesso e restaurar backup; o desenho da tela não muda.

**Ruins / riscos:**
- Errar o código de recuperação aqui atrasa também a recuperação de acesso (mesmo contador). Aceito: é o
  mesmo código e a mesma pessoa (o Allan).
- O código de recuperação passa duas vezes pela rede, mas só por `localhost` (rota só do computador).
