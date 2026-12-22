# ADR-0014: Backup diário criptografado em outra hospedagem

**Status:** PROPOSTO (direção do Allan em 20/12/2026; a hospedagem só será escolhida depois do software pronto) ·
**Data:** 20/12/2026 · **Substitui:** ADR-0005 e ADR-0010 · **Card:** #35

## Contexto

O sistema roda na Oracle, numa máquina fraca. Se ela for apagada, o disco falhar ou a conta for
bloqueada, os dados somem junto com o único backup. Os dados incluem avaliações de saúde das alunas
(LGPD), então a cópia nunca pode sair do servidor sem criptografia.

## Decisão (direção do Allan)

1. Um **cron na máquina da Oracle** gera a cópia todo dia: `rosamaria.db` (cópia consistente do SQLite,
   com `VACUUM INTO` ou a API de backup, nunca copiando o arquivo aberto) e as fotos dos alunos
   (subpasta `uploads/alunos/`, a implementar) e os laudos da nutricionista, quando existirem.
2. A cópia é **comprimida e criptografada antes de sair** e enviada para o **Cloudflare R2**, em outro
   provedor. Assim a perda da Oracle não leva os backups. Plano gratuito de 10 GB; acima disso, cerca de
   US$ 0,015 por GB ao mês; saída de dados grátis.
3. A **chave de decriptografia** (privada) fica só com o Allan, fora do servidor, para a recuperação. O
   servidor guarda só a chave pública.

## O que entra e o que não entra

- **Entra:** o banco (cópia segura, `VACUUM INTO`), por inteiro todo dia; as fotos dos alunos e os laudos
  da nutricionista, enviados de forma incremental (só os novos, cada arquivo trancado uma vez).
- **Não entra:** as fotos de exercícios e aparelhos (`uploads/` atual). Se houver perda, a Rosa tira de
  novo.
- **Retenção:** 30 dias para os backups do banco.

## Como criptografar (recomendação)

Criptografia com **chave pública** (por exemplo `age`): o servidor guarda só a chave **pública**, que
tranca mas não abre. A chave **privada** fica com o Allan. Se invadirem a Oracle ou a hospedagem do
backup, não conseguem ler as cópias. Com uma senha única guardada no servidor, quem invade o servidor
leria tudo.

**Risco:** perdeu a chave privada, perdeu os backups. Guardar em pelo menos dois lugares (gerenciador de
senhas e cópia impressa), nunca no repositório nem na Oracle.

## A decidir

| Item | Sugestão |
| --- | --- |
| Hospedagem do backup | **Adiada pelo Allan até o software estar pronto.** Sugestão: armazenamento de objetos barato de outro provedor, acessado por chave só de gravação |
| Hospedagem do backup | Decidido (21/12/2026): Cloudflare R2, acessado por chave só de gravação |
| Frequência | Diária, de madrugada |
| Retenção | Decidido (21/12/2026): 30 dias para o banco; regra para as fotos e laudos fica a definir |
| Aviso de falha | Se o backup falhar ou não rodar em 26 h, avisar (junto com o alerta por e-mail, no fim) |
| Teste de restauração | Restaurar numa máquina limpa antes da homologação e uma vez por mês |

## Consequências

- Some o e-mail de backup, a senha de app do Google e o código de recuperação.
- O contrato `/backup/password` e `/backup/restore` (hoje com o código de recuperação) precisa ser
  reescrito quando o card #35 for implementado.
- Backup sem teste de restauração não vale: o teste entra nos critérios de aceite do card.
