# ADR-0001: Manter Node.js + Express + SQLite + React/PWA, com sincronização própria

**Status:** Aceito · **Data:** 29/11/2026 · **Quem decidiu:** Allan (aprovação 2), proposta do Arquiteto
**Relacionados:** ADR-0002 a ADR-0008 · Opções completas: `docs/arquitetura/opcoes-de-stack.md`

## Contexto

O protótipo (RF-01 a RF-10) já roda em JavaScript: React 18 + Vite 6 + vite-plugin-pwa nas telas,
Express 4 no servidor e SQLite pelo módulo nativo `node:sqlite` (Node ≥ 22.13). Esta rodada traz
celular sem o computador (RF-11), conflitos (RF-12), ~~código de acesso~~ *(superado por login e senha, ADR-0012)* e digital (RF-13), backup por
e-mail (RF-14), atualização por pendrive (RF-15), avisos (RF-16, RF-17), falta com sugestão (RF-18) e
marcação por exercício (RF-19).

Restrições que pesam: só rede local, R$ 0 por mês, computador simples de 4 GB sem Docker (RNF-12),
única integração é o e-mail (RNF-15), e o código precisa ser legível para júnior. A parte do celular
roda no navegador, então é JavaScript em qualquer opção.

## Opções consideradas

| Opção | Resumo | Por que não (ou por que sim) |
| --- | --- | --- |
| **A** | Manter Node/Express/SQLite/React e escrever a sincronização às claras | Escolhida |
| B | Igual à A, com RxDB no celular | Biblioteca grande e opaca; criptografia gratuita descontinuada, a boa é paga; mais pesada no celular de 2 GB (RNF-07; na época 2 s, hoje 3 s com desbloqueio, ADR-0009) |
| C | Servidor reescrito em Python/FastAPI | Duas linguagens; regra (RN-E7, RN-12, RN-E1) duplicada em JS e Python; +2 a 4 semanas |

## Decisão

**Opção A** (Allan, 29/11/2026). Dependências novas permitidas nesta rodada: **`dexie`** (banco do
navegador), **`nodemailer`** (e-mail do backup) e **`multicast-dns`** (nome `rosamaria.local`). *(Superado em 20/12/2026: `nodemailer` e `multicast-dns` saíram com o backup por e-mail e a rede local; ver a revisão abaixo.)* Todo o
resto vem do próprio Node (`node:crypto`, `node:zlib`, `node:sqlite`, `fs.statfs`) ou do navegador
(Web Crypto, WebAuthn, IndexedDB). A lista fechada está em `docs/arquitetura/padroes.md`.

Versão do Node fixada: **Node 22 LTS (≥ 22.13)**. *(Superado em 20/12/2026: o Node não vai mais no pendrive; no servidor Oracle ele fica em `/opt/node22`, ver ADR-0013.)*

## Consequências

**Boas**
- Uma linguagem do celular ao computador. As regras de `shared/domain/` rodam no celular offline e no
  servidor com o mesmo código (nada duplicado).
- Reaproveita RF-01 a RF-10 e os testes existentes.
- Sem dependência nativa: instalar é copiar pasta (RF-15).
- Custo mensal continua R$ 0.

**Ruins / riscos**
- A sincronização é escrita por nós: é o ponto de maior risco. Mitigação: protocolo pequeno
  (ADR-0002) e testes de rede escritos e travados pelo QA antes do código (RNF-05).
- `node:sqlite` é recente e mostra aviso de "experimental" no Node 22. Mitigação: todo acesso ao banco
  passa por `server/db.js` e pelos repositórios; se for preciso trocar por `better-sqlite3`, muda um
  lugar só (exigiria novo ADR).
- Node 22 sai do suporte em abril de 2027. Mitigação: subir para o LTS seguinte numa atualização por
  pendrive, com novo ADR.

## Decisões que derivam desta

| ADR | Assunto |
| --- | --- |
| 0002 | Protocolo de sincronização offline e conflitos |
| 0003 | Nome fixo do computador na rede e certificado — *DESCARTADO em 20/12/2026 (nuvem)* |
| 0004 | Acesso: código, sessões, aparelhos, criptografia no celular e digital |
| 0005 | Backup por e-mail e restauração |
| 0006 | Pacote de atualização por pendrive |
| 0007 | Migrations versionadas no SQLite |
| 0008 | Marcação por exercício (RF-19) |

## Revisão (20/12/2026): sistema na nuvem, sem Docker

A stack **continua a mesma** (Node.js + Express + SQLite + React/PWA). O que mudou é onde roda: na
máquina da Oracle, não mais num computador da academia. Decisões do Allan:

- **Sem Docker**, nem no notebook nem na Oracle (máquina fraca). O React só precisa de Node no
  `npm run build`; em produção o Express entrega os arquivos prontos e a API.
- Em produção: Node como serviço (systemd) + Caddy para HTTPS (certificado do Let's Encrypt) + SQLite
  em arquivo. Detalhes na lista do ADR-0013.
- Os arquivos Docker de `deploy/` (`Caddyfile`, `docker-compose.yml`) e o `Dockerfile` da raiz **não são usados** e aguardam remoção: [DECISÃO PENDENTE DO ALLAN: apagar o legado Docker; ver pendencias-de-decisao.md]. A pasta usada é `deploy/oracle/`.
- "Só rede local" e "R$ 0 por mês" (Contexto) deixam de valer: o sistema fica na internet e o backup
  vai para outra hospedagem (ADR-0014).

