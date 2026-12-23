> **HISTÓRICO — substituído pelas decisões de 20–22/12/2026.** Não usar como fonte de decisão: o sistema roda na nuvem (Oracle, HTTPS), com login por usuário e senha, backup criptografado no Cloudflare R2, trava por digital (ADR-0015) e envio em segundo plano só no Android (ADR-0016). Este texto fica para registro.

# Handoff: rosa-maria-health-club, ui-ux-specialist → frontend-specialist

Etapa: 3 → 4 · Aprovações: 1 (spec), 2 (stack, Opção A) e 3 (telas, com ajustes), todas em 29/11/2026.

## Onde estão os artefatos

- **Pacote para o front (comece por aqui):** `docs/design/pacote-front.md`
- Wireframes W01–W17: `docs/design/wireframes/telas-rodada-2.md`
- Protótipo de referência: `docs/design/prototipo/index.html` (código `RM-482915`)
- Textos finais (IDs T-xx): `docs/design/textos-da-interface.md`
- Fluxos F1–F13: `docs/design/fluxos.md`
- Identidade e tokens: `DESIGN.md`, `src/styles/tokens.css` (sem mudança)
- Contratos e cards: `docs/arquitetura/openapi.yaml`, `docs/arquitetura/mapa-de-cards.md` (Taiga #26–#38)

## Decisões já tomadas com o Allan

- Copiar em cada código da primeira configuração ("Copiado ✓" por 2 s), sem imprimir; a caixa
  "Anotei os dois códigos" continua obrigatória.
- Celular trava na hora ao ir para segundo plano ou ao bloquear a tela; aviso "Continuar usando"
  só antes do bloqueio por falta de uso (60 s computador, 30 s celular).
- Horário lotado clicável com confirmação; aviso curto da falta no celular; "Quer abrir com a digital?".
- Senha do e-mail de backup: só o Allan; "Trocar" pede o código de recuperação.
- Nome do celular automático e renomeável no computador (Configurações › Celular, W13).
- Avisos de 3 dias sem enviar (CA-17.4) no computador e no celular.
- RNF-07: 3 s do ícone ao atendimento, contando o desbloqueio (pacote §6).

## Perguntas em aberto

- Lacunas de contrato G1–G5 (pacote §10): renomear celular, aviso de 3 dias, senha protegida, nome
  automático, ADR-0004 com 2 s. Não invente rota: espere o tech-lead (via software-engineer).
- Perguntas ao Allan (pacote §11): "sincroniza" no aviso, nome automático (código do modelo), linha
  de apoio depois de copiar o código de recuperação.
- Teste de 5 min com a Rosa (`docs/design/teste-com-usuario.md`) ainda não feito; pode gerar ajuste.

## O que o próximo agente deve fazer

- Implementar card a card na ordem do `mapa-de-cards.md`, usando o mapa tela → card do pacote §4.
- Não mexer em `tests/` (travado pelo QA). Nenhum valor solto no CSS: só `tokens.css`.
- Cumprir os 13 itens de acessibilidade do pacote §8 e as metas de desempenho do §6.

## Skills sugeridas

- `tailwind-design-system` (só como referência de tokens; o projeto usa CSS puro), `ui-a11y`,
  `fixing-accessibility`, `ux-feedback`, `ui-motion`
