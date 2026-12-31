> **HISTÓRICO — substituído pelas decisões de 20–22/12/2026.** Não usar como fonte de decisão: o sistema roda na nuvem (Oracle, HTTPS), com login por usuário e senha, backup criptografado no Cloudflare R2, trava por digital (ADR-0015) e envio em segundo plano só no Android (ADR-0016). Este texto fica para registro.

# Handoff — etapa 1 → etapa 2 (tech-lead)

Projeto: `rosa-maria-health-club` — repositório privado MrSautchuk/rosa-maria-health-club.
Aprovação 1 (spec) dada pelo Allan em 29/11/2026. Cards no Taiga: #26 a #38, etiqueta `rosamaria`,
todos em "A fazer".

## Entradas

- Spec aprovada: `docs/spec/` (PRD em `docs/spec/prd.md`, rastreabilidade no fim dele).
- Protótipo existente: React 18 + Vite 6 + vite-plugin-pwa, Express 4, SQLite (`node:sqlite`, Node ≥ 22.13),
  HTTPS local com CA própria restrita à rede local (`server/certs.js`), dados em `data/`.
- Identidade: `DESIGN.md`.

## Decisões já tomadas pelo Allan (não reabrir)

- Só rede local, sem custo recorrente, sem nuvem. Sem Docker no estúdio.
- Rosa é a única usuária. Celular: qualquer Android 10+/iOS 16.4+; computador: Windows 10/11.
- Celular funciona sem o computador por tempo indeterminado (RN-02, RN-03); conflito = última
  alteração vence + sinalização (RN-01, exceção da falta remarcada).
- Código `RM-` + 6 dígitos, recuperação longa com o Allan, digital no celular, bloqueio RN-11.
- Backup diário por Gmail, criptografado, sem fotos; limpeza por Apps Script (fora do sistema).
- Atualização presencial por pendrive com volta automática.
- Exercício por exercício (RF-19) substitui o "treino realizado" único.

## O que a etapa 2 precisa decidir

1. Opções de stack para a evolução (manter a atual é o caminho natural; avaliar o que falta para
   sincronização offline, armazenamento criptografado no celular e envio de e-mail).
2. Modelo de sincronização (identificadores, fila de pendências, detecção de conflito) com o
   `database-architect`, incluindo a mudança de RF-19 (marcação por exercício).
3. **Nome fixo do computador na rede** para a biometria (WebAuthn não aceita IP): ex. mDNS
   `rosamaria.local` ou DNS do roteador; impacto no certificado (hoje só `localhost` + IPs privados).
4. Formato do pacote de atualização por pendrive e verificação de integridade.
5. ADR, estrutura, `openapi.yaml` atualizado e modelo de dados.

## Saída esperada

`docs/arquitetura/opcoes-de-stack.md` em linguagem simples para a aprovação 2 do Allan, ADR e contratos.
