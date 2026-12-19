# Visão do produto — Rosa Maria Health Club

Rodada: **robustez em ambientes imprevisíveis** (29/11/2026). Base: protótipo já construído a partir de
`prompt_rosa_maria_health_club.md`, que continua valendo (confirmado pelo Allan em 29/11/2026).

## Problema

A Rosa organiza alunos, treinos, agenda e presença de forma manual. O protótipo já resolve isso, mas
foi construído supondo um ambiente ideal: computador sempre ligado no estúdio, Wi-Fi estável, celular
sempre na mesma rede, Windows e celular com configurações padrão. Na vida real:

- o computador que serve o sistema é o notebook do Léo, que **sai do estúdio** para as vendas dele;
- o celular da Rosa pode ser **qualquer modelo** e ela pode trocar quando quiser;
- o Wi-Fi cai, o IP do computador muda, antivírus bloqueia, o Windows vem com animações desligadas,
  fonte aumentada, alto contraste etc.;
- hoje não há login nem cópia de segurança fora do computador: se o notebook for perdido, os dados vão
  junto, e qualquer um na rede abre o sistema.

## Cliente e partes interessadas

| Quem | Papel |
| --- | --- |
| Rosa | Personal trainer (Ed. Física), dona da rotina de treinos. **Única usuária do sistema** |
| Léo | Marido, cuida do administrativo da academia (planilha própria). Não usa o sistema. Hoje empresta o notebook que serve o sistema |
| Allan | Software house. Suporte presencial, atualização por pendrive, guarda o código de recuperação |

## Objetivo desta rodada

O sistema continua funcionando — sem perder dados e sem travar a rotina da Rosa — em qualquer
computador e celular que eles venham a usar, e mesmo quando o computador não está no estúdio.

## Métrica de sucesso

- **Zero perda de dados** registrados pela Rosa (no celular ou no computador) no período de
  acompanhamento de 30 dias após a entrega.
- **Zero atendimento travado**: a Rosa consegue ver o treino e marcar presença/treino feito em 100% dos
  atendimentos, com ou sem o computador ligado.
- O roteiro de aceite no estúdio, com o celular real da Rosa, passa inteiro.

## Perfis de usuário

| Perfil | Onde | O que faz |
| --- | --- | --- |
| Rosa no computador | Notebook/desktop do estúdio | Cadastros (alunos, exercícios, treinos), agenda, frequência, evolução, configurações |
| Rosa no celular | Durante o atendimento, com ou sem rede | Ver agenda e treinos, marcar presença/falta, marcar treino feito |

Sem outros perfis, permissões ou contas de aluno nesta rodada.

## Identidade visual

O cliente **tem identidade**: monograma "R" e nome reconstruídos do cartaz do estúdio, preto e dourado,
documentados em `DESIGN.md` (confirmado pelo Allan em 29/11/2026). Não há arquivo vetorial oficial do
logo. As telas novas (código de acesso, aviso de conflito, alerta de backup) seguem o mesmo `DESIGN.md`.
Kit de marca: fora desta rodada.
