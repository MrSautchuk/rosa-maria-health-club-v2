# Wireframes — telas novas e alteradas (rodada 2)

Baixa fidelidade, **mobile first (360 px)**; tablet e computador descritos abaixo de cada tela.
Visual final no protótipo `../prototipo/index.html`. Componentes e tokens: `src/styles/tokens.css`
e `src/components/ui.jsx` (nada novo de identidade). Textos exatos: `../textos-da-interface.md`.

Legenda: `[ BOTÃO ]` principal (dourado) · `( Botão )` secundário · `‹ link ›` · `[x]` caixa ·
`▓` faixa preta de letreiro · `!` aviso · `⏱` aguardando envio · `RM-______` campo de código.

Atualizado em 29/11/2026 com os ajustes da aprovação 3 (Allan): Copiar nos códigos (W02), travar na
hora no celular (W04, W05, W16), W06 (recuperação), "Trocar" senha protegido (W12b), W13
(Configurações › Celular, com renomear) e avisos de 3 dias (W07b, W07c, W13).

Revisado em 20/12/2026 pelo ADR-0009: no celular (W04, W05, W05b, W16), o desbloqueio passa a ser o prompt do Android. As seções são marcadas abaixo.

**Revisão de 23/12/2026 (docs, #133):** o sistema roda na nuvem (ADR-0013), com login por usuário e senha (ADR-0012) e backup no Cloudflare R2 (ADR-0014). Partes com código de acesso, código de recuperação, e-mail de backup, rede local, certificado local e Wi-Fi do estúdio estão marcadas como superadas ou como histórico. Textos novos ou alterados estão marcados "a aprovar pelo Allan". Telas que dependem de decisão do Allan estão em `docs/handoff/pendencias-de-decisao.md`.

Regras comuns: alvos ≥ 48 px no celular (≥ 24 px exigido pelo WCAG 2.2, 2.5.8); ação principal na
metade de baixo no celular; erro junto ao campo com ícone + texto; código de erro sempre visível
quando é falha de ambiente (`Cód. de erro XXX-000`).

---

## W01 — Primeira abertura: como começar (computador) · F1

> *Textos dos cartões superados (ADR-0012 e ADR-0014).* Versão nova, a aprovar pelo Allan: "Começar do zero · O sistema cria a senha provisória do primeiro acesso." / "Restaurar de um backup · Use o arquivo de backup e a chave que está com o Allan." O desenho abaixo é histórico.

```
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
▓  (R)  ROSA MARIA · HEALTH CLUB    ▓
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓  ← fio dourado
  PRIMEIRA CONFIGURAÇÃO
  Vamos deixar o sistema pronto.

  ┌────────────────────────────────┐
  │ COMEÇAR DO ZERO                │  cartão-botão inteiro clicável
  │ O sistema cria seus códigos de │
  │ acesso agora.            →     │
  └────────────────────────────────┘
  ┌────────────────────────────────┐
  │ RESTAURAR DE UM BACKUP         │
  │ Use o arquivo do e-mail e o    │
  │ código de recuperação.   →     │
  └────────────────────────────────┘
```

- Computador (≥ 1024): cartão central de 560 px sobre marfim, os dois cartões lado a lado.
- Estados: carregando (esqueleto dos 2 cartões); erro ao gerar → `notice-danger` + "Tentar de novo".

## W02 — Seus códigos (mostrados uma única vez) · CA-13.1, RN-05

> *HISTÓRICO — superado (ADR-0012, 20/12/2026): não há mais código de acesso nem código de recuperação. A tela substituta é a de senha provisória mostrada uma vez (T-19.6 para o administrador; desenho a fazer, a aprovar pelo Allan).*

```
▓ PRIMEIRA CONFIGURAÇÃO                ▓
▓ SEUS CÓDIGOS                         ▓
  ! Anote agora. Eles aparecem só      (notice-warning, ícone triângulo)
    desta vez.

  CÓDIGO DE ACESSO  — para você
  ┌────────────────────────────────┐
  │   RM-482 915        ( ⧉ Copiar)│  44 px, tabular, agrupado 3+3
  └────────────────────────────────┘
  Você usa todo dia para abrir o sistema
  no computador e no celular.

  CÓDIGO DE RECUPERAÇÃO — entregue ao Allan
  ┌────────────────────────────────┐
  │  RM-7KQ2-X9MB-4TJP-8WHN        │  23 px, grupos separados
  │                     ( ⧉ Copiar)│  no celular/estreito o botão desce
  └────────────────────────────────┘
  Serve para criar um código novo se você
  esquecer, e para abrir os backups.
  Guarde em papel, longe do computador.

  [x] Anotei os dois códigos e vou
      entregar o de recuperação ao Allan.

  [        CONTINUAR         ]  desabilitado até marcar (motivo ao lado)
```

- Cada código tem botão **Copiar** (secundário, 44 px, ícone Lucide `copy` + texto) (Allan,
  29/11/2026, CA-13.1). Ao copiar, o botão vira "Copiado ✓" (ícone `check`, cor `success`) por 2 s e
  volta; o leitor de tela ouve "Código copiado." pela região `aria-live`. O nome acessível começa
  pelo texto visível: "Copiar código de acesso" / "Copiar código de recuperação". O que vai para a
  área de transferência é o código **sem os espaços visuais** (`RM-482915`; recuperação com traços).
  Se o navegador recusar, T-02.10 (selecione e anote). Seleção de texto também permitida. Sem imprimir.
- A caixa "Anotei os dois códigos…" continua obrigatória: copiar **não** habilita o Continuar.
- Variante **código novo** (F4/CA-13.6): só o bloco do código de acesso, título "SEU CÓDIGO NOVO",
  caixa "Anotei o código novo".
- Fechar/voltar sem marcar → diálogo T-02.6.
- Computador: os dois blocos lado a lado (grid 2 col), caixa e botão abaixo, centralizados.

## W03 — Tela travada (computador) · CA-13.2, CA-13.4

> *Superado no campo de entrada (ADR-0012): o campo de código de acesso e a "espera crescente" com código saem; a entrada passa a ser usuário e senha (desenho a fazer, a aprovar pelo Allan). A regra de travar após 15 min sem uso (RN-11) segue válida.*

```
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
▓            (R)                     ▓  anilha com monograma
▓       ROSA MARIA HEALTH CLUB       ▓
▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓
  SISTEMA TRAVADO
  Travou sozinho por segurança depois de
  15 minutos sem uso.

  Código de acesso
  ┌─────┬──────────────────┬────────┐
  │ RM- │ ● ● ● ● ● ●      │ Mostrar│  prefixo fixo; 6 números; type=password
  └─────┴──────────────────┴────────┘
  (erro aqui: ⓧ O código não confere. Restam 2 tentativas antes da espera.)

  [           ABRIR            ]
              ‹ Esqueci o código ›
```

### W03b — Espera crescente (6º erro em diante) · RN-04

```
  Código de acesso
  ┌─────┬──────────────────┐
  │ RM- │                  │  desabilitado (aria-disabled + motivo)
  └─────┴──────────────────┘
  ⏱ Muitas tentativas erradas.
    Tente de novo em  0:30           (número tabular; anuncia no início e no fim)
  [  ABRIR  ] desabilitado
              ‹ Esqueci o código ›   sempre disponível
```

- Estados: carregando ("Conferindo…" no botão, ≤ 1 s); erro de rede no computador local → T-03.7
  com `AUTH-9xx`; sucesso → volta à tela anterior com o rascunho.
- Celular (W04) usa o mesmo layout dentro do cabeçalho preto do app.

## W04 — ~~Código de acesso no celular~~ · CA-13.3 (substituída no celular pelo ADR-0009, 20/12/2026; seção mantida como histórico)

Igual ao W03, com: teclado numérico (`inputmode="numeric"`), botão "ABRIR" grudado acima do teclado,
link "Usar a digital" (quando cadastrada) e "Esqueci o código" → folha com T-04.4.

**Quando o celular trava (CA-13.2, Allan 29/11/2026):**

| Situação | O que acontece |
| --- | --- |
| ~~App vai para segundo plano, tela do aparelho bloqueada, app fechado~~ Revisado em 20/12/2026 (ADR-0009): ao abrir do zero ou voltar depois de mais de 5 min fora | Prompt do Android (W05). Até 5 min fora: não pede nada |
| ~~5 min sem toque com o app aberto~~ | ~~W16 aparece aos 4:30 ("O app trava em 0:30"); sem resposta, trava~~ Sem W16 no celular (ADR-0009) |

- Ao destravar, volta à mesma tela, com o que estava marcado ou digitado (rascunho da avaliação).
- **Leve de propósito (RNF-07, 3 s do ícone ao atendimento):** esta tela e a W05 não carregam
  agenda nem treinos. Só depois de destravar o app abre os dados do dia e mostra o atendimento do
  horário atual. Detalhes no `../pacote-front.md` §6.

## W05 — Desbloqueio pelo Android no celular · CA-13.7 (revisado em 20/12/2026 pelo ADR-0009)

Sem tela própria para a digital. Ao abrir do zero ou voltar depois de mais de 5 min fora, a casca nativa mostra o prompt do Android: digital ou rosto, com PIN ou padrão junto (Android 9 e 10: botão "Usar o bloqueio do celular"; Android 7 e 8: só PIN ou padrão). Enquanto ele está aberto, a página mostra só a tela travada, sem dados.

- **W05b** (cadastro da digital): removida. O app não cadastra digital.
- **W05c**: *superado (ADR-0012), não há código de acesso a trocar.*
- Celular sem bloqueio de tela: abre sem trava, com o aviso fixo "Este celular não tem bloqueio de tela. Configure um para proteger os dados da Rosa."
- Sessão vencida: tela de login (ADR-0012), ainda sem desenho.

#### Versão anterior (substituída pelo ADR-0009; não usar)


```
▓ (R) ROSA MARIA                       ▓
          ┌──────────┐
          │  ◎ digital│   ícone 64 px (Lucide fingerprint)
          └──────────┘
     TOQUE NO LEITOR DE DIGITAL
     O leitor do celular já abriu.

  [      USAR A DIGITAL       ]   reabre o leitor (se fechou)
  (       Usar a senha       )   aprovado em 21/12/2026
```

- **W05b** (1ª vez): "QUER ABRIR COM A DIGITAL?" / "É mais rápido que digitar a senha. A senha
  continua valendo." → `[ USAR A DIGITAL ]` `( Agora não )`. Pode ligar depois em Ajustes do app.
- **W05c** (código mudou no computador): "O CÓDIGO DE ACESSO MUDOU" / campo RM- / `[ CONFIRMAR ]`.
- Falhou 3× → cai no W04 com T-05.5. Endereço por IP: superado (ADR-0013), sem a linha T-05.6.
- Abre sozinho ao voltar do segundo plano ou da tela bloqueada (é o caso mais comum do dia: a Rosa
  bloqueia o celular entre um aluno e outro). O pedido de digital do próprio aparelho **não** conta
  como "foi para segundo plano" (não pode travar de novo em loop).

## W06 — Esqueci o código: redefinir com o código de recuperação (computador) · CA-13.5

> *HISTÓRICO — superado (ADR-0012 e ADR-0014): não há código de recuperação. A redefinição de senha é feita pelo administrador no painel (a desenhar, a aprovar pelo Allan).*

```
▓ ← SISTEMA TRAVADO                    ▓
▓ CRIAR UM CÓDIGO NOVO                 ▓
  Use o código de recuperação, que fica com o Allan.

  Código de recuperação
  ┌────────────────────────────────┐
  │ RM-____-____-____-____         │  aceita colar; maiúsculas e traços sozinhos
  └────────────────────────────────┘
  (erro: ⓧ O código de recuperação não confere. Confira com o papel do Allan.)

  [      CRIAR CÓDIGO NOVO      ]
              ‹ Voltar ›
```

- Confere → W02 variante (código novo, com Copiar). Erros: mesma espera crescente (contador próprio).
- Mesmo campo e mesmas regras do passo 2 do W14 e do W12b (componente único `RecoveryCodeField`).
- Textos: título "Criar um código novo", apoio "Use o código de recuperação, que fica com o Allan.",
  botão "Criar código novo", erro T-12.20, letras proibidas T-12.18.

## W07 — Indicador de conexão + aguardando envio (todas as telas do celular) · CA-11.6, CA-11.2

```
▓ ‹  SEX 27/11  ›                (🔔3) ▓  sino com contador (badge dourado + número)
▓ ▣ Conectado ao computador · 08:15   ▓  linha de status 44 px, tocável
▓───────────────────────────────────── ▓
     ou
▓ ▢ Sem o computador · última vez 07:58▓  ícone diferente (monitor riscado) + texto
```

- Tocar na linha abre folha inferior (T-07.4): o que dá para fazer sem o computador, quantas
  marcações aguardam envio e "Tudo será enviado sozinho".
- Em cada item marcado sem envio: `⏱ aguardando envio` (texto pequeno, `text-muted` sobre
  `surface-sunken`, 6,0:1). Some quando envia (CA-11.3).

### W07b — Central de notificações no celular · CA-17.1

> *O aviso de 3 dias deste desenho (texto com "Wi-Fi do estúdio" e "computador ligado") é superado: usar T-07.12 (sem Wi-Fi do estúdio nem computador ligado; ADR-0013). Textos a aprovar pelo Allan.*

```
▓ ← AVISOS                             ▓
  ┌────────────────────────────────┐
  │ ⏱  Há 3 marcações neste celular│
  │    que ainda não foram enviadas │
  │    ao computador.               │
  │    Elas vão sozinhas quando o   │
  │    celular encontrar o computador│
  └────────────────────────────────┘
  ┌────────────────────────────────┐   só com 3 dias sem enviar (CA-17.4)
  │ !  Este celular não envia ao    │   notice-warning, fica em 1º lugar
  │    computador há 3 dias         │
  │    Abra o Rosa Maria no Wi-Fi do│
  │    estúdio, com o computador    │
  │    ligado. As marcações vão     │
  │    sozinhas.                    │
  └────────────────────────────────┘
  Vazio: ✓ Tudo enviado ao computador.
         Última vez: hoje às 08:15.
```

- O aviso de 3 dias (T-07.12) conta no número do sino e aparece mesmo com 0 marcações pendentes.
  Some sozinho no primeiro envio que der certo. Não tem "dispensar".
- 3 dias = 72 h desde o último envio que deu certo, contadas pelo relógio do celular.

### W07c — Central de notificações no computador · CA-17.2, CA-17.3

```
▓ AVISOS                    3 não lidos ▓
  PARA RESOLVER
  ┌─────────────────────────────────────────────┐
  │● ! Alerta de backup · BKP-101   27/11 05:02 │  ● = não lido (ponto + "Novo" p/ leitor)
  │    O backup de hoje não foi enviado. [Resolver]│
  ├─────────────────────────────────────────────┤
  │● ⇄ Marcação para conferir       27/11 08:20 │
  │    Ana Souza · 27/11 07:30       [Resolver] │
  ├─────────────────────────────────────────────┤
  │  ↻ Ana Souza faltou, remarcar?  27/11 07:41 │
  │                                  [Remarcar] │
  └─────────────────────────────────────────────┘
  ├─────────────────────────────────────────────┤
  │● ▢ O celular Android não sincroniza há 3 dias  29/11 08:00 │  CA-17.4
  │    As marcações feitas nele desde 26/11…   [Ver celulares]   │  → W13
  └─────────────────────────────────────────────┘
  OUTROS AVISOS
  │  ⬆ Sistema atualizado · 1.4.0    26/11 18:00 │ (Marcar como lido)
```

- Aviso de 3 dias: "Para resolver", ícone monitor riscado (mesmo do celular) em `warning`; some
  sozinho quando aquele celular enviar de novo (não dá para dispensar). Um aviso por celular.

- Acesso: sino na barra lateral com o número; "Ver todos" na Visão geral.
- Avisos "Para resolver" não têm "dispensar" (só somem quando resolvido, CA-17.3); exceção: falta,
  que tem "Não vai remarcar" na própria tela de remarcação.
- Vazio: "Nenhum aviso. Tudo em ordem." Carregando: 3 linhas-esqueleto. Erro: T-00.2.

## W08 — Modo atendimento: exercício por exercício (celular) · RF-19

```
▓ ← ANA SOUZA                          ▓
▓ ▢ Sem o computador · última vez 07:58▓
  PRESENÇA
  [ ✓ PRESENTE ] [ ✕ FALTA ]
  TREINOS
  ┌────────────────────────────────┐
  │ TREINO A — SUPERIORES  [2/4 exercícios] ⌃│ selo tag-outline
  ├────────────────────────────────┤
  │ [✓] ~~SUPINO RETO~~             │  riscado + text-muted (7,0:1)
  │     ~~3 × 12 · 24 kg · 60 s~~  ⏱│  fundo surface-sunken (6,0:1)
  ├────────────────────────────────┤
  │ [✓] ~~REMADA BAIXA~~            │
  │     ~~3 × 12 · 30 kg · 60 s~~   │
  ├────────────────────────────────┤
  │ [ ] DESENVOLVIMENTO             │  linha inteira = alvo (≥ 64 px)
  │     3 × 10 · 8 kg · 60 s        │  caixa visual 28 px, borda text-muted
  ├────────────────────────────────┤
  │ [ ] TRÍCEPS CORDA               │
  │     3 × 15 · 15 kg · 45 s       │
  └────────────────────────────────┘
  ( + Lançar avaliação )
```

- Todos marcados → selo vira `[✓ Treino realizado]` (verde, ícone + texto) e aviso curto T-08.5.
- **Sem** o botão "Marcar treino como realizado" (CA-19.1).
- Falta marcada → caixas desabilitadas, linha T-08.7 acima da lista.
- Teclado: Tab entre caixas, Espaço marca. Leitor: "Supino reto, 3 por 12, 24 quilos, 60 segundos,
  caixa de seleção, marcada" + anúncio "Supino reto feito. 2 de 4 exercícios."
- Carregando: esqueleto de 4 linhas; vazio (treino sem exercícios): T-08.8.
- Tablet/computador: mesma lista com largura máx. 640 px.

## W09 — Lançar avaliação pelo celular · CA-11.7

```
▓ ← NOVA AVALIAÇÃO · ANA SOUZA         ▓
  Data        [ 27/11/2026  ▾]
  Peso (kg)   [ 64,5        ]   inputmode=decimal
  Cintura (cm)[             ]
  Quadril (cm)[             ]
  … (lista das medidas cadastradas)
  Observações (opcional) [          ]

  ⓘ As avaliações anteriores e a evolução ficam no computador.

  [     SALVAR AVALIAÇÃO      ]   fixo no rodapé
```

- Sucesso sem computador: T-09.4; conectado: T-09.5. Nenhuma medida preenchida → erro T-09.6.
- Rascunho guardado se o celular travar no meio (volta preenchido após desbloquear).

## W10 — Conflito: as duas versões (computador) · RF-12

```
▓ ← AVISOS                                   ▓
▓ MARCAÇÃO PARA CONFERIR                     ▓
▓ Ana Souza · sex 27/11 às 07:30 · Presença  ▓
  Esta marcação foi mudada no celular e no computador antes de
  eles se falarem. Ficou valendo a mais recente. Confira:

  ┌──────────────────────┐ ┌──────────────────────┐
  │ VALENDO AGORA  ✓     │ │ OUTRA VERSÃO         │
  │ [✓ Presente]         │ │ [✕ Falta]            │
  │ Feita no celular     │ │ Feita no computador  │
  │ (Galaxy da Rosa)     │ │                      │
  │ 27/11 às 08:12       │ │ 27/11 às 08:05       │
  └──────────────────────┘ └──────────────────────┘
  [ MANTER COMO ESTÁ ]   ( Trocar pela outra versão )
```

- Abaixo de 720 px (celular, ou notebook com zoom 200%): os cartões empilham; botões em largura total.
- `can_swap=false`: "Trocar" com `aria-disabled` e motivo T-10.6 logo abaixo (visível, não tooltip).
- `kind=rejected` (marcação do celular não pôde ser aplicada): um só cartão + T-10.8, botão "Entendi".
- Fim: aviso "Conferido" e, se houver outro, "Próximo (1 de 2)".
- Visão geral: `notice-warning` "2 marcações para conferir" + ‹Conferir› (CA-12.3).

## W11 — "Aluno faltou, remarcar?" (computador) · RF-18

```
▓ ← AVISOS                                          ▓
▓ ANA SOUZA FALTOU, REMARCAR?                       ▓
▓ Falta de sex 27/11 às 07:30                       ▓
  MELHORES HORÁRIOS
  ┌──────────────┐┌──────────────┐┌──────────────┐
  │ SEG 30/11    ││ QUA 02/12    ││ SEG 30/11    │
  │ 07:30        ││ 07:30        ││ 08:30        │
  │ Mesmo horário││ Mesmo horário││ Mais perto do│
  │ de sempre    ││ de sempre    ││ horário dela │
  │ ✓ Vaga · 2/4 ││ ✓ Vaga · 3/4 ││ ✓ Vaga · 1/4 │
  │[REMARCAR AQUI]││(Remarcar aqui)││(Remarcar aqui)│  só o 1º em dourado
  └──────────────┘└──────────────┘└──────────────┘
  OU ESCOLHA NA AGENDA DOS PRÓXIMOS 7 DIAS
        SÁB 28  SEG 30   TER 01  QUA 02 …
  07:30 ✕Lotado ✓Vaga    ✕Lotado ✓Vaga
        4/4     2/4      4/4     3/4
  08:30 ✓Vaga   ✕Lotado  …
  (verde sutil: success-soft + ✓ + "Vaga";  vermelho: danger-soft + ✕ + "Lotado"; pips + número)

                         ‹ Não vai remarcar ›  (longe do botão principal)
```

- Celular/zoom 200%: sugestões empilhadas; agenda vira lista por dia (dia = cabeçalho, horários em
  linhas de 48 px). Sem rolagem horizontal.
- Lotado é clicável e pede confirmação (RN-E1, T-11.7). Horário passado não aparece.
- Sem sugestão (nenhuma vaga em 7 dias): T-11.9. Carregando: 3 cartões-esqueleto + grade-esqueleto.
- Sucesso: tela de fim com o novo horário (pico-fim) e "Voltar aos avisos".

## W12 — Configurações › Backup (computador) · RF-14

```
▓ CONFIGURAÇÕES                                ▓
  [Acesso] [Backup] [Celular] [Sistema]          abas (4 itens)
  [Histórico: o alerta de backup fica só no painel admin, decisão (f); não aparece nesta tela]
  ┌ ! Alerta, estamos enfrentando problemas ao realizar o backup ┐
  │   | Cód. de erro BKP-101                    (só quando há)   │
  └──────────────────────────────────────────────────────────────┘
  BACKUP EM OUTRA HOSPEDAGEM (a aprovar pelo Allan; ADR-0014)
  Hospedagem (Cloudflare R2)   configurada pelo Allan, sem campo de e-mail
  Horário do backup          [ 05:00 ▾ ]   dica: roda no servidor, todo dia
  (sem senha de e-mail: campo removido, ADR-0014)
  [ SALVAR ]

  ÚLTIMO BACKUP QUE DEU CERTO
  ✓ Hoje, 27/11 às 05:00 (há 5 horas)
  ( Enviar backup de teste )  → "Enviando…" → resultado na linha abaixo
```

- Sem hospedagem configurada: aviso do Allan (a aprovar); botão de teste desabilitado com motivo. (Texto antigo de e-mail superado.)
- Nunca houve backup: "Ainda não houve nenhum backup. Envie um de teste para conferir."
- **Faixa de alerta** (desenho antigo, superado pela decisão (f)): o alerta de backup e de disco fica **só no painel admin**, não nas telas da Rosa. Descrição antiga, para registro:
  `danger` sólido + branco (6,7:1), ícone triângulo, texto exato T-12.1, ‹Ver detalhes›. Não fecha
  (RN-08); some sozinha após um backup bom.
- **Acesso:** troca de senha própria (a desenhar; ADR-0012). Antigo "Trocar código de acesso": superado.
- **Celular:** W13.
- **Sistema:** versão e banco, só leitura. O aviso de disco fica só no painel admin (decisão (f)).

### W12b — Trocar a senha do e-mail (só o Allan) · RF-14, RNF-SEG-05

> *HISTÓRICO — superado (ADR-0014, 20/12/2026): não há senha de e-mail de backup. Desenho mantido apenas para registro.*

```
  ┌ ▓ TROCAR A SENHA DO E-MAIL ▓ ─────────────┐   diálogo
  │ Só o Allan troca esta senha. Para         │
  │ continuar, digite o código de recuperação.│
  │ Código de recuperação                     │
  │ [ RM-____-____-____-____ ]                │
  │                  ( Voltar ) [ CONTINUAR ] │
  └───────────────────────────────────────────┘
          ↓ código confere
  ┌ ▓ TROCAR A SENHA DO E-MAIL ▓ ─────────────┐
  │ Senha nova do e-mail                      │
  │ [ ●●●●●●●●●●●●●●●● ] (Mostrar)            │  autocomplete=new-password
  │ A senha de 16 letras criada pelo Allan na │
  │ conta Google do backup.                   │
  │                ( Voltar ) [ SALVAR SENHA ]│
  └───────────────────────────────────────────┘
          ↓ "Senha do e-mail trocada. Envie um backup de teste para conferir." (T-12.22)
```

- Código errado: T-12.20 junto ao campo; do 6º erro em diante, a mesma espera de RN-04 (contador
  do código de recuperação, o mesmo do W06).
- A senha nunca volta para a tela (o sistema só sabe se está configurada). O botão "Trocar" é
  `button` com aspecto de link (abre diálogo, não muda de página).

## W13 — Configurações › Celular: celulares conectados e renomear · CA-17.4, CA-17.5, RF-13

```
▓ CONFIGURAÇÕES                                ▓
  [Acesso] [Backup] [Celular] [Sistema]
  ENDEREÇO DO SISTEMA
  https://rosamaria.204.216.176.48.sslip.io   (HTTPS; sem certificado a instalar)
  CELULARES CONECTADOS
  ┌───────────────────────────────────────────────────┐
  │ GALAXY A12                         ( Renomear )   │
  │ Última conexão: hoje às 08:15                     │
  │                       ‹ Desconectar este celular ›│
  ├───────────────────────────────────────────────────┤
  │ IPHONE                             ( Renomear )   │
  │ ! Não envia há 3 dias · última: 26/11 às 18:02    │  warning: ícone + texto
  │                       ‹ Desconectar este celular ›│
  └───────────────────────────────────────────────────┘
  Vazio: Nenhum celular conectado. Abra o endereço acima no celular e entre com usuário e senha. *(a aprovar pelo Allan)*
```

- Nome automático pelo modelo do aparelho ao conectar (T-12.23). **Renomear** abre diálogo com o
  campo "Nome do celular" já preenchido e selecionado (T-12.24 a T-12.26); o nome novo vale nos
  avisos e nos conflitos dali em diante.
- "Desconectar" fica longe do "Renomear" (link no rodapé da linha) e pede confirmação T-12.14.
- Celular: linhas empilhadas, botões em largura total. Carregando: 2 linhas-esqueleto. Erro: T-00.2.
- Endereço vem de `GET /info`. Sem certificado local (nuvem, ADR-0013). Nome fixo na rede: superado.

## W14 — Restaurar backup (computador novo) · CA-14.6

```
▓ RESTAURAR DE UM BACKUP          Passo 1 de 2 ▓
  Arquivo do backup
  ┌ Arraste o arquivo aqui ou ( Escolher arquivo ) ┐
  └ rosamaria-2026-11-26.rmbackup ✓ ──────────────┘
  [ CONTINUAR ]
---------------------------------------------- Passo 2 de 2
  Chave de restauração (com o Allan) *(a aprovar pelo Allan; ADR-0014)*
  [ campo da chave ]
  [ RESTAURAR ]   → "Restaurando… não desligue o servidor" (passos com ✓)
```

## W15 — Celular sem conexão (2 min) · CA-16.4 · NET-102 (revisado em 21/12/2026)

```
▓ ▢ Sem o computador · última vez 07:58▓
  ┌ ! ESTOU SEM CONEXÃO NO MOMENTO ────────┐ notice-warning
  │ Você pode continuar marcando           │
  │ normalmente.                           │
  │ ( Tentar de novo )                     │
  │ Cód. de erro NET-102                   │
  └────────────────────────────────────────┘
```

- Sem passos de Wi-Fi nem de "computador ligado": o sistema fica na nuvem (T-15.1). Some sozinho quando a conexão volta.

## W16 — Aviso antes de travar por falta de uso (só computador, 60 s; celular removido em 21/12/2026) · RN-11, CA-13.2, WCAG 2.2.1

```
  ┌ ▓ VAI TRAVAR POR SEGURANÇA ▓ ─────────┐   diálogo
  │ O sistema trava em 0:58 por falta de   │
  │ uso. O que você digitou fica guardado. │
  │ [ CONTINUAR USANDO ]                    │
  └────────────────────────────────────────┘
```

- **Só** antes do bloqueio por falta de uso (Allan, 29/11/2026): computador aos 14 min (T-16.1).
- **Celular: aviso removido em 21/12/2026 por decisão do Allan.** Depois dos 5 min fora, a trava só tranca a cópia local (não apaga nada).
- No celular, ir para segundo plano ou bloquear a tela do aparelho trava na hora, sem este aviso.
- Qualquer toque, tecla ou "Continuar usando" zera a contagem e fecha o aviso. Esc não fecha.

## W17 — Atualização (computador) · CA-15.4, CA-15.5

```
  ✓ ATUALIZAÇÃO CONCLUÍDA                ✕ A ATUALIZAÇÃO NÃO DEU CERTO
  Versão 1.4.0 instalada.                Voltamos para a versão 1.3.0.
  Seus dados foram preservados.          Seus dados estão como antes.
  [ ABRIR O SISTEMA ]                    Avise o Allan · Cód. de erro UPD-201
                                         [ ABRIR O SISTEMA ]
```
