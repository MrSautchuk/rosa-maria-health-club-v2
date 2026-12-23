> **HISTÓRICO — substituído pelas decisões de 20–22/12/2026.** Não usar como fonte de decisão: o sistema roda na nuvem (Oracle, HTTPS), com login por usuário e senha, backup criptografado no Cloudflare R2, trava por digital (ADR-0015) e envio em segundo plano só no Android (ADR-0016). Este texto fica para registro.

# Handoff — rosa-maria-health-club: ui-ux-specialist → software-engineer

Etapa: 3 · Aprovações: 1 (spec) e 2 (stack, Opção A) em 29/11/2026 · Pede: **aprovação 3** (telas).

## Onde estão os artefatos

- Apresentação para o Allan: `docs/design/apresentacao.md` (links, resumo das revisões, decisões e perguntas)
- Protótipo clicável: `docs/design/prototipo/index.html` (código da demonstração RM-482915)
- Fluxos: `docs/design/fluxos.md` · Wireframes: `docs/design/wireframes/telas-rodada-2.md`
- Textos: `docs/design/textos-da-interface.md`
- Revisões: `docs/design/revisao-usabilidade.md` (seção Rodada 2), `docs/design/revisao-acessibilidade.md`
- Teste com a Rosa (roteiro): `docs/design/teste-com-usuario.md`
- Identidade: `DESIGN.md` (sem mudança) · Arquitetura: `docs/arquitetura/`

## Decisões já tomadas

- Nada de identidade nova; só tokens de `src/styles/tokens.css`. Nenhuma imagem gerada.
- Nenhum código de produção alterado (`src/` e `server/` intocados).

## Perguntas em aberto (para o Allan)

As 4 perguntas e as 5 decisões a confirmar estão no fim de `docs/design/apresentacao.md`.

## O que fazer depois

1. Apresentar ao Allan e trazer a aprovação 3 (e as respostas).
2. Allan conduz o teste de 5 min com a Rosa; ui-ux-specialist ajusta.
3. Depois da aprovação: ui-ux-specialist escreve `docs/design/pacote-front.md` (passo 9) e os
   handoffs para QA e frontend-specialist; registrar no Supabase (`aprovado`, `approval_number = 3`,
   `handoff`, `current_stage = 4`).

## Skills sugeridas

- `usability-hci-laws`, `accessibility-compliance-accessibility-audit`, `ux-copy`, `tailwind-design-system`
