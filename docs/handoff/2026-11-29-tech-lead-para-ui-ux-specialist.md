> **HISTÓRICO — substituído pelas decisões de 20–22/12/2026.** Não usar como fonte de decisão: o sistema roda na nuvem (Oracle, HTTPS), com login por usuário e senha, backup criptografado no Cloudflare R2, trava por digital (ADR-0015) e envio em segundo plano só no Android (ADR-0016). Este texto fica para registro.

# Handoff — rosa-maria-health-club: tech-lead → ui-ux-specialist

Etapa: 3 · Aprovação 1 (spec) e aprovação 2 (stack, Opção A) em 29/11/2026, ambas do Allan.

## Onde estão os artefatos

- Spec: `docs/spec/` (PRD em `docs/spec/prd.md`). Identidade: `DESIGN.md`. Revisão anterior: `docs/design/revisao-usabilidade.md`.
- Arquitetura: `docs/arquitetura/` — ADRs (`adr/README.md`), `estrutura.md`, `padroes.md`,
  `openapi.yaml` (campos que cada tela recebe), `modelo-de-dados.md`, `mapa-de-cards.md`.
- Taiga: cards #26–#38, etiqueta `rosamaria`.

## Decisões que afetam as telas

- Celular offline: toda marcação aparece na hora com "aguardando envio"; indicador "conectado ao
  computador / sem o computador" + hora da última sincronização em toda tela do celular (CA-11.6).
- Bloqueio: computador 15 min; celular ao fechar e 5 min, com digital ou código (RN-11). No iPhone
  abaixo do iOS 18 a digital funciona igual para a Rosa (diferença só interna). Se o celular ficar no
  endereço por IP (último recurso, ADR-0003), não há digital: só código.
- Configuração inicial mostra os dois códigos **uma única vez** (CA-13.1).
- Conflito: tela com as duas versões (valor, onde, quando), botões "manter" e "trocar"; "trocar" pode
  estar indisponível com explicação (`Conflict.can_swap`).
- Central: computador com avisos e não lidos; celular só "Há X marcações… não enviadas" (RF-17).
- Remarcar: até 3 sugestões + 7 dias com lotado/livre, cor **e** texto/ícone (`RescheduleSuggestions`).
- Exercício por exercício: checklist com riscado esmaecido ≥ 4,5:1, alvo ≥ 24 px, selo "X/Y" (RF-19).
- Backup: e-mail, horário, senha de app, botão de teste, último backup bom, faixa de alerta com código.
- Restauração (computador novo): escolher arquivo + código de recuperação.
- Configurações: endereço do celular escolhido (`rosamaria.local` / `rosamaria.home.arpa` / IP),
  certificado, lista de aparelhos com "revogar".
- Erros de ambiente sempre com "Cód. de erro XXX-000" visível (`padroes.md` §1).

## Perguntas em aberto

- Nome final na rede e versão do celular da Rosa: o Allan levanta depois de terça. Não bloqueia telas.

## O que o próximo agente deve fazer

Fluxos e telas novas acima (mobile first) dentro do `DESIGN.md`, textos da interface em português sem
termo técnico, revisão WCAG 2.2 AA (RNF-13) para a aprovação 3.

## Skills sugeridas

- `ui-ux-pro-max`, `wcag-audit-patterns`, `mobile-design`, `design-system`
