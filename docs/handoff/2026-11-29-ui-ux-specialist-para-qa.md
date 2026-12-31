> **HISTÓRICO — substituído pelas decisões de 20–22/12/2026.** Não usar como fonte de decisão: o sistema roda na nuvem (Oracle, HTTPS), com login por usuário e senha, backup criptografado no Cloudflare R2, trava por digital (ADR-0015) e envio em segundo plano só no Android (ADR-0016). Este texto fica para registro.

# Handoff: rosa-maria-health-club, ui-ux-specialist → qa

Etapa: 3 → 4 · Aprovação 3 (telas) em 29/11/2026, com ajustes já aplicados.

## Onde estão os artefatos

- Pacote para o front: `docs/design/pacote-front.md` (estados por tela §3, offline §5, travar e
  RNF-07 §6, acessibilidade §8)
- Revisões de design (0 falhas): `docs/design/revisao-usabilidade.md` (Rodada 2 + Ajustes da
  aprovação 3), `docs/design/revisao-acessibilidade.md`
- Textos exatos para conferir: `docs/design/textos-da-interface.md`
- Protótipo: `docs/design/prototipo/index.html` (código `RM-482915`; botões "Simular" mostram estados)

## O que conferir na tela implementada (além da matriz RNF-01 a RNF-06)

- WCAG 2.2 AA com axe, teclado e leitor de tela real (TalkBack, VoiceOver, NVDA): não foi feito no
  design, só no código do protótipo.
- Copiar: copia o código sem espaços; "Copiado ✓" por 2 s; leitor ouve "Código copiado."; copiar não
  libera o Continuar.
- Celular: segundo plano ou tela do aparelho bloqueada → trava na hora, sem aviso; 4 min 30 s sem
  toque → aviso de 30 s; o pedido de digital não pode travar em loop; rascunho volta depois de abrir.
- RNF-07: marcas `app-start`, `lock-visible`, `unlock-input`, `atendimento-visible` (pacote §6);
  ≤ 3 s sem o tempo da Rosa, no celular de referência.
- "Trocar" a senha do e-mail pede o código de recuperação; erro e espera crescente.
- Avisos de 3 dias aparecem depois de 72 h sem envio e somem no próximo envio (computador e celular).
- Renomear celular: o nome novo aparece no conflito (W10) e no aviso de 3 dias.

## Perguntas em aberto

- Lacunas de contrato G1–G5 (pacote §10) e perguntas ao Allan (pacote §11) podem mudar textos e rotas.

## Skills sugeridas

- `accessibility-compliance-accessibility-audit`, `usability-hci-laws`, `wcag-audit-patterns`, `accesslint-audit`
