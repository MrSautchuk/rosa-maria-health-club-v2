# Visão do produto — Rosa Maria Health Club

Rodada: **robustez em ambientes imprevisíveis** (29/11/2026). Base: protótipo já construído a partir de
`prompt_rosa_maria_health_club.md`, que continua valendo (confirmado pelo Allan em 29/11/2026).

> **Revisão 20/12/2026:** o sistema roda na nuvem (Oracle, HTTPS), com login por usuário e senha e três papéis
> (ADR-0012, ADR-0013). Partes do texto de 29/11 sobre computador no estúdio, rede local e pendrive foram superadas.

## Problema

A Rosa organiza alunos, treinos, agenda e presença de forma manual. O protótipo já resolve isso, mas
foi construído supondo um ambiente ideal: servidor sempre ligado, internet estável, celular com
configurações padrão. Na vida real:

- o celular da Rosa pode ser **qualquer modelo** e ela pode trocar quando quiser;
- a internet do celular cai no meio do atendimento, o navegador vem com animações desligadas, fonte
  aumentada, alto contraste etc.;
- antes da nuvem, não havia login nem cópia de segurança fora do computador: se o equipamento fosse perdido,
  os dados iam junto. Hoje há login por papel e backup criptografado fora do servidor (RF-13, RF-14).

## Cliente e partes interessadas

| Quem | Papel |
| --- | --- |
| Rosa | Personal trainer (Ed. Física), dona da rotina de treinos. Papel **personal** no sistema |
| Léo | Marido, cuida do administrativo da academia (planilha própria). Não usa o sistema |
| Allan | Software house. Administrador do sistema (papel **superuser**): suporte, logs, painel `/admin`, backups |
| Nutricionista | Papel **nutritionist**: acompanha avaliações e laudos (portal em preparação) |

## Objetivo desta rodada

O sistema continua funcionando — sem perder dados e sem travar a rotina da Rosa — em qualquer
celular e computador que eles venham a usar, e mesmo quando a conexão com a internet cai.

## Métrica de sucesso

- **Zero perda de dados** registrados pela Rosa (no celular ou no sistema) no período de
  acompanhamento de 30 dias após a entrega.
- **Zero atendimento travado**: a Rosa consegue ver o treino e marcar presença/treino feito em 100% dos
  atendimentos, com ou sem conexão com o sistema.
- O roteiro de aceite, com o celular real da Rosa, passa inteiro.

## Perfis de usuário

| Perfil (papel) | Onde | O que faz |
| --- | --- | --- |
| Personal (Rosa) no computador | Navegador do computador | Cadastros (alunos, exercícios, treinos), agenda, frequência, evolução, configurações (abas do papel) |
| Personal (Rosa) no celular | Durante o atendimento, com ou sem conexão | Ver agenda e treinos, marcar presença/falta, marcar treino feito, lançar avaliação |
| Nutricionista | Navegador | Acompanhamento de avaliações e laudos, configurações do papel (portal em preparação) |
| Administrador (superuser, Allan) | Painel `/admin` | Logs de erro, saúde do sistema, usuários, auditoria, exclusão de aluno (RN-E6) |

Contas de aluno não existem nesta rodada.

## Identidade visual

O cliente **tem identidade**: monograma "R" e nome reconstruídos do cartaz do estúdio, preto e dourado,
documentados em `DESIGN.md` (confirmado pelo Allan em 29/11/2026). Não há arquivo vetorial oficial do
logo. As telas novas (tela de senha, aviso de conflito, alerta de backup) seguem o mesmo `DESIGN.md`.
Kit de marca: fora desta rodada.
