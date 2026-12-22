# Pacote para o front — rodada "robustez" (W01–W17)

> *Revisado em 20/12/2026 (nuvem): ADR-0012 trocou o código de acesso por usuário e senha. As telas de código e as rotas `/auth/*` de código estão riscadas como superadas; a redação de cada tela é a aprovar pelo Allan.*

Projeto: Rosa Maria Health Club · Etapa 3, passo 9 · 29/11/2026.
Aprovação 3 dada pelo Allan em 29/11/2026, com ajustes (`apresentacao.md`, "Decisões do Allan"),
já aplicados neste pacote e nos artefatos abaixo.
Para: `frontend-specialist` (implementa) e QA (etapa 4, confere).

> **Revisado em 20/12/2026 pelo ADR-0009:** no celular (app Android), o desbloqueio é o prompt do próprio Android (digital ou PIN/padrão), sem WebAuthn e sem trava imediata. Os trechos afetados estão marcados como revisados; o texto anterior fica riscado ou em seção de histórico.

## 0. Como usar este pacote

| O quê | Onde | Regra |
| --- | --- | --- |
| Identidade, cores, fontes, assinaturas | `DESIGN.md` | Não muda. Nada de cor, fonte ou raio novo |
| Tokens já no formato da stack | `src/styles/tokens.css` | Fonte única dos valores (variáveis CSS; o projeto não usa Tailwind). Nenhum valor solto no CSS |
| Desenho de cada tela | `wireframes/telas-rodada-2.md` (W01–W17) | Mobile first; o computador vem descrito embaixo de cada tela |
| Visual de referência | `prototipo/index.html` (código `RM-482915`) | Classes com os mesmos nomes de `src/styles` (`btn`, `tag`, `notice`, `m-head`…). Não é código de produção: é a referência de visual e de comportamento |
| Textos finais | `textos-da-interface.md` (IDs `T-xx.y`) | Copiar exatamente. Caixa alta só por CSS (`text-transform`) |
| Fluxos e requisito de cada passo | `fluxos.md` (F1–F13) | — |
| Contratos | `docs/arquitetura/openapi.yaml`, `mapa-de-cards.md` | Lacunas de contrato no §10 |
| Revisões | `revisao-usabilidade.md`, `revisao-acessibilidade.md` | 0 falhas; requisitos para o front no §8 |

Ordem dos cards (de `mapa-de-cards.md`): `#26 → #27 → #28 → #30 → #29 → #31 → #33 → #34 → #35 → #32 → #37 → #36 → #38`.

Imagens: **nenhuma imagem nova**. Só ícones Lucide (`lucide-react`, já no projeto), sempre ao lado
de texto, com `aria-hidden="true"` (lista no §9). Nenhum espaço reservado de foto.

---

## 1. Tokens (papéis → variáveis de `src/styles/tokens.css`)

| Papel | Variável | Uso nas telas novas |
| --- | --- | --- |
| Faixa de letreiro, cabeçalho do celular | `--ink` (texto `--on-dark-strong`, `--text-on-dark`) | Topo de todas as telas, cabeçalho de diálogo |
| Fio dourado | `--gold` 1–2 px | Embaixo da faixa e do cabeçalho do diálogo |
| Fundo de trabalho / painéis | `--paper` / `--surface` / `--surface-sunken` | Exercício feito e "aguardando envio" em `--surface-sunken` |
| Réguas | `--line`, `--line-strong` | Divisórias de 1 px. **Nunca** como borda de controle (1,7:1) |
| Texto / secundário | `--text` / `--text-muted` | `--text-muted` também é a borda de caixas e campos (7,0:1) |
| Ação principal | `--gold` + texto `--on-gold`; `--gold-hover`, `--gold-press` | Um único botão dourado por tela |
| Dourado como texto no claro | `--gold-ink` | Links ("Trocar", "Esqueci o código"), eyebrows |
| Dourado no escuro | `--gold-on-dark` | "Sem o computador", links no cabeçalho preto, contador do sino |
| Sucesso | `--success` / `--success-soft` | Presente, Vaga, Treino realizado, "Copiado ✓" |
| Erro | `--danger` / `--danger-soft`; `--on-danger` | Falta, Lotado, faixa de alerta de backup (sólido) |
| Informação | `--info` / `--info-soft` | Falta a remarcar, sem e-mail de backup |
| Aviso | `--warning` / `--warning-soft` | Horário cheio, "Anote agora", NET-, 3 dias sem enviar |
| Tipografia | `--font-display` (Montserrat 700/800, caixa alta), `--font-body` (Manrope), `--font-monogram` (só o R) | Escala `--fs-xs … --fs-hero` (12 · 13 · 15 · 16 · 19 · 23 · 28 · 44) |
| Números | `font-variant-numeric: tabular-nums` (classe `.num`) | Códigos, horários, contagens, datas |
| Espaços | `--s-1 … --s-18` (4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48 · 56 · 72) | Ritmo de 8 px |
| Raios | `--r-xs 2 · --r-sm 3 · --r-md 4 · --r-lg 6 · --r-pill` | Cantos vivos |
| Sombras | `--shadow-card: none`; `--shadow-raised` (só diálogo/menu); `--shadow-toast` | Profundidade por borda |
| Movimento | `--t-fast 120ms`, `--t-med 180ms`, `--ease` | `prefers-reduced-motion: reduce` desliga tudo |
| Foco | `--focus` (claro), `--focus-dark` (preto), `--focus-inset` | Anel de 6,2:1 / 9,3:1 (o app é só escuro; no código os dois valem o anel dourado `#e0be76`, 10,3:1 sobre `surface`). Em alto contraste do Windows o foco vira contorno `Highlight` (base.css, 20/12/2026) |
| Alvo | `--touch: 48px` | Mínimo 44 px em qualquer controle novo |
| Layout | `--sidebar-w 244px`, `--content-max 1160px` | — |

**Breakpoints:** o app troca para o modo celular em `max-width: 760px` (já existe em `App.jsx`).
Dentro das telas, os grupos lado a lado (códigos, versões do conflito, sugestões, cartões do W01)
empilham abaixo de **720 px** de largura disponível; use container query (`@container`) para que
isso também valha com a barra lateral e com zoom de 200% em 1366 px.

---

## 2. Componentes

Existentes em `src/components/ui.jsx` (reusar): `PageHeader` (faixa de letreiro), `Field`, `Dialog`,
`ConfirmDialog`, `EmptyState`, `Pips`, `Loading` (esqueleto), `ErrorState`, `Async`,
`AttendanceTag`, `RescheduleTag`, `ExecutionTag`, `Toast` (`src/components/Toast.jsx`).

Novos (nome sugerido → onde aparece). Estados em todos: normal, hover, foco, pressionado,
desabilitado (`aria-disabled` + motivo visível, nunca `disabled` em botão), erro, carregando.

| Componente | Telas | Variações e estados | Acessibilidade |
| --- | --- | --- | --- |
| `CodeDisplay` | W02 | `access` (44 px, 3+3 com espaço visual) · `recovery` (23 px, grupos com traço, `nowrap`) | Texto selecionável; o espaço visual é CSS (não vai para a cópia) |
| `CopyButton` | W02, W02 variante | normal "Copiar" (ícone `Copy`) → "Copiado ✓" (`Check`, `success` sobre `success-soft`, borda `success`) por 2 s → volta. Falha → T-02.10 | `button`; `aria-label="Copiar código de acesso"` / `"…de recuperação"`; anúncio "Código copiado." na região `aria-live` única; 44 px de altura |
| ~~`AccessCodeField`~~ *(superado, ADR-0012: a aprovar campo de senha)* | ~~W03, W04, W05c, Acesso~~ | prefixo fixo `RM-` + 1 campo de 6 números + "Mostrar/Esconder" · variante escura (celular) · erro · desabilitado na espera | Um campo só (não 6 caixinhas); `type=password`, `inputmode=numeric`, `autocomplete=current-password`, `username` oculto; colar liberado; erro com `aria-invalid` + `aria-describedby` |
| `RecoveryCodeField` | W06, W12b, W14 | Aceita colar, põe maiúsculas e traços sozinho, recusa I/O/0/1 com T-12.18 | `autocomplete=off`, `autocapitalize=characters`, `spellcheck=false` |
| `WaitCountdown` | W03b, W06, W12b | `m:ss` visual a cada segundo + hora fixa opcional ("às 08:42") | Leitor ouve só início e fim (T-03.6); a região do número tem `aria-live=off` |
| `IdleWarningDialog` | W16 | computador 60 s (T-16.1) · celular: removido em 21/12/2026 por decisão do Allan (T-16.2) | `dialog` modal; foco no "Continuar usando"; Esc **não** fecha; contagem não anunciada a cada segundo |
| `LockScreen` | W03, W04, W05 | computador (cartão central) · celular (cabeçalho preto) · motivo "falta de uso" opcional (T-03.1c) | Sobreposição que **não desmonta** a rota de baixo (rascunho preservado); `inert` no conteúdo de baixo |

| `BiometricPrompt` | W05, W05b | leitor aberto · falhou (T-05.5) · indisponível por IP (T-05.6) | Botão "Usar a senha" sempre visível (aprovado em 21/12/2026; antes "Usar o código") |
 main
| `ConnectionIndicator` | W07 (todas as telas do celular) | conectado (`MonitorCheck`) · sem computador (`MonitorOff`, `gold-on-dark` sobre `graphite`) | `button` com `aria-expanded`/`aria-controls` abrindo a folha T-07.4; 44 px |
| `PendingLine` | W07, W08 | "aguardando envio" com `Clock`, `text-muted` sobre `surface-sunken` | Texto visível (não só ícone) |
| `BellBadge` | W07, barra lateral | número em `gold` sobre `ink` | Nome "Avisos, {n} não lidos" (T-07.8) |
| `NotificationItem` | W07b, W07c | não lido (filete dourado + negrito + "Novo" só para leitor) · lido · tipo: backup / conflito / falta / atualização / disco / **celular 3 dias** · "Para resolver" sem dispensar | `li` com título, `time`, um botão de ação com verbo |
| `ExerciseCheckRow` | W08 | normal · feito (riscado 2 px no nome, 1 px no token, `text-muted` sobre `surface-sunken`, **sem opacidade**) · pendente de envio · travado por falta | `input type=checkbox` nativo dentro do `label` da linha inteira (≥ 64 px); caixa visual 28 px, borda `text-muted` 2 px; `fieldset` + `legend` com o nome do treino; anúncio T-08.4 |
| `ProgressTag` | W08 | "{f}/{t} exercícios" (contorno) · "Treino realizado" (`success`, ícone) | Texto, não só cor |
| `VersionCard` | W10 | valendo agora (borda preta, topo dourado) · outra versão · recusada (T-10.8) | `article` + `dl` (Onde/Quando) |
| `SuggestionCard` | W11 | 1ª em dourado, outras secundárias · carregando "Remarcando…" | Nome do botão começa por "Remarcar aqui" |
| `SlotButton` | W11 | vaga (`success-soft`, ✓, "Vaga", n/c) · lotado (`danger-soft`, ✕, "Lotado", n/c, pede confirmação) | `aria-label` começa pelo visível: "07:30 Lotado, 4 de 4 ocupados, Seg 30/11"; 56 px |
| `AlertBand` | Todas do computador | faixa `danger` sólida, texto exato T-12.1, link "Ver detalhes"; não fecha | `role="alert"` só na primeira aparição; depois texto estático (não repetir anúncio a cada tela) |
| `DeviceRow` | W13 | normal · 3 dias sem enviar (`warning`, ícone + T-12.27) · carregando · "Renomear" (topo) e "Desconectar" (rodapé, longe) | "Renomear {nome}" como nome acessível |
| `RenameDeviceDialog` | W13 | campo preenchido e selecionado · erros T-12.25 · sucesso T-12.26 | Foco no campo ao abrir; volta para "Renomear" ao fechar |
| `ChangeMailPasswordDialog` | W12b | passo 1 código de recuperação · espera (RN-04) · passo 2 senha nova · sucesso T-12.22 | `autocomplete=new-password` + `username` oculto (e-mail do backup); "Mostrar"; aceita colar com espaços |
| `Sheet` (folha inferior) | W07, W04 "Esqueci" | aberta · fechada | Fecha com Esc e com o mesmo botão; foco volta a quem abriu |

---

## 3. Telas

Formato: rota sugerida · card · contrato · componentes · estados · textos · responsivo.
Rotas no padrão das atuais (`/agenda`, `/configuracoes`); `target_route` das notificações usa as
mesmas. Medidas comuns: botões principais `--touch` (48 px); campo de código 56 px; diálogo
`min(460px, 100vw − 32px)`; painel máx. 640 px; lista do celular máx. 640 px no tablet/computador.

### W01 — Primeira configuração: como começar (computador) · F1
- Rota: `/primeira-configuracao` (quando `GET /auth/status` → `configured=false`). Card **#27** (+ **#35** pelo caminho "Restaurar").
- Contrato: ~~`GET /auth/status`; "Começar do zero" → `POST /auth/setup`~~ *(superado, ADR-0012; a aprovar)*.
- Componentes: `PageHeader` (faixa), 2 cartões-botão inteiros clicáveis (`button`), ícone de seta.
- Estados: carregando = esqueleto dos 2 cartões; erro ao gerar = `notice-danger` + "Tentar de novo" (T-00.2) + `AUTH-9xx`; sucesso = W02.
- Textos: T-02.1, T-02.2, T-02.3.
- Responsivo: 360 px empilhados; ≥ 720 px lado a lado, cartão central de 560 px.

### W02 — Seus códigos (uma única vez) · CA-13.1, RN-05 · **ajuste da aprovação 3**
- Rota: continua em `/primeira-configuracao` (passo 2). Card **#27**.
- Contrato: ~~resposta do `POST /auth/setup`~~ *(superado, ADR-0012: senha provisória mostrada uma vez; a aprovar)* (os dois códigos só nela; não guardar no front depois de sair da tela). Variante "código novo": resposta de `POST /auth/recover` (W06) ou `POST /auth/access-code/rotate` (Acesso).
- Componentes: `notice-warning` (T-02.4), 2 × (`CodeDisplay` + `CopyButton`), caixa "Anotei…", botão "Continuar" (`aria-disabled` até marcar, motivo T-02.8 visível e ligado por `aria-describedby`), diálogo de saída T-02.6.
- Comportamento do Copiar (Allan, 29/11/2026): `navigator.clipboard.writeText(código sem espaços)`; o computador abre por `localhost`/HTTPS (contexto seguro). Rótulo "Copiado ✓" por 2 s (timer reinicia a cada clique). Falhou → T-02.10. **Copiar não marca a caixa nem libera o Continuar.** Sem "Imprimir".
- Estados: sucesso = anilha "Tudo pronto" + "Configurar backup" (F1); sair sem marcar = T-02.6.
- Textos: T-02.4 a T-02.10.
- Responsivo: blocos empilhados; ≥ 720 px lado a lado. O Copiar desce para baixo do código quando falta espaço (flex-wrap).

### W03 / W03b — Sistema travado e espera (computador) · CA-13.2, CA-13.4, RN-04
- Sobreposição `LockScreen` sobre a rota atual (não é rota). Card **#27**.
- Contrato: ~~`POST /auth/unlock`~~ *(superado: login por senha, a aprovar)* (429 com `retry_after_seconds` → `WaitCountdown`); ~~`GET /auth/status` ao recarregar a página.~~
- Componentes: ~~`AccessCodeField`~~ campo de senha (a aprovar), botão "Abrir" ("Conferindo…" ≤ 1 s), link-botão "Esqueci o código" → W06 (sempre ativo, inclusive na espera).
- Estados: erro 1º–4º T-03.4; 5º T-03.4b; incompleto T-03.5 (não conta como erro); espera T-03.6; falha inesperada T-03.7 `AUTH-901`; sucesso = some a sobreposição, mesma tela e rascunho.
- Textos: T-03.1 a T-03.8.

### W04 — ~~Código de acesso~~ Entrada no celular (senha ou digital) · CA-13.3 *(revisado em 20/12/2026, ADR-0012; a aprovar)* · **ajuste da aprovação 3**
- Sobreposição `LockScreen` (variante escura). Card **#27** (conferência local, offline) + **#28** ~~(dados cifrados).~~ *(revisado em 20/12/2026: sem criptografia no app)*
- Contrato: nenhum na conferência (local, ADR-0004); ~~`POST /auth/verify`~~ só no W05c (superado).
- Componentes: ~~`AccessCodeField`~~ campo de senha escuro (a aprovar), "Abrir" grudado acima do teclado, "Usar a digital", "Esqueci o código" → `Sheet` T-04.4.
- **Quando trava** (CA-13.2): app em segundo plano, tela do aparelho bloqueada ou app fechado → **na hora, sem aviso**; 5 min sem toque → W16 aos 4:30. Detalhe técnico no §6.
- Estados: iguais ao W03 (contagem de erros guardada no celular); falta de uso → apoio T-03.1c.
- Textos: T-03.1b, T-03.1c, T-03.2 a T-03.6, T-04.4.

### W05 / W05b / W05c — Digital no celular · CA-13.7, ~~CA-13.8~~
- Card **#32** (W05, W05b); W05c **#27** + **#32**.
- Contrato: WebAuthn local; W05c ~~`POST /auth/verify`~~ (superado; a aprovar) (com device token).
- Comportamento: o leitor abre sozinho ao mostrar a tela, inclusive ao voltar do segundo plano. Se o navegador exigir um toque para abrir o leitor, o botão "Usar a digital" faz isso (o texto T-05.1 continua valendo). Falhou 3× → W04 com T-05.5. ~~Endereço por IP → só W04 com T-05.6.~~ *(superado, sem IP na nuvem)* W05b aparece uma vez, depois do primeiro desbloqueio por código, se o aparelho tiver digital.
- Textos: T-05.1 a T-05.7 (T-05.2, T-05.3, T-05.5 e T-05.7 revisados em 20/12/2026, ver `textos-da-interface.md`).
- **W05c** ~~(código mudou no computador, CA-13.8)~~ *superado em 20/12/2026 (ADR-0012): não há código a trocar. Tela de sessão vencida no celular: a aprovar.*

### W06 — Esqueci o código: código de recuperação (computador) · CA-13.5
- Passo dentro da `LockScreen` (não é rota; a tela de baixo e o rascunho continuam). Card **#27**.
- Contrato: ~~`POST /auth/recover`~~ (superado: recuperação de senha pelo painel do superuser, ADR-0012; a aprovar), com espera crescente.
- Componentes: `RecoveryCodeField`, botão "Criar código novo", "Voltar".
- Estados: erro T-12.20, letras proibidas T-12.18, espera T-03.6; sucesso → W02 variante (com Copiar).

### W07 — Indicador de conexão e "aguardando envio" (celular) · CA-11.2, CA-11.6
- Em todas as telas do celular, abaixo da barra do cabeçalho. Card **#28**.
- Contrato: estado local (`src/offline/connection.js`); contagem da `outbox`.
- Componentes: `ConnectionIndicator` (44 px), `Sheet` T-07.4, `PendingLine`, `BellBadge`.
- Estados: conectado T-07.1; sem computador T-07.2; envio feito → toast T-07.7.

### W07b — Avisos no celular · CA-17.1, **CA-17.4** · **ajuste da aprovação 3**
- Rota: `/atendimento/avisos`. Card **#33** (contagem da `outbox`, **#28**).
- Contrato: local (outbox + data do último envio que deu certo).
- Componentes: `NotificationItem` (pendências T-07.5), **aviso de 3 dias** (`notice-warning`, T-07.12, em 1º lugar).
- Regra dos 3 dias: 72 h desde o último envio que deu certo, pelo relógio do celular; aparece mesmo com 0 pendências; conta no sino; some sozinho no próximo envio; sem "dispensar".
- Estados: vazio T-07.6; com pendências T-07.5.

### W07c — Central de avisos (computador) · CA-17.2, CA-17.3, **CA-17.4**
- Rota: `/avisos`; sino na barra lateral; "Ver todos" na Visão geral. Card **#33** (avisos criados por #29, #34, #35, #36, #37).
- Contrato: `GET /notifications`, `POST /notifications/{id}/read`, `POST /notifications/{id}/dismiss` (só falta); `Dashboard.notifications_unread`. Aviso de 3 dias: `device_stale` (ADR-0011).
- Componentes: seções "Para resolver" / "Outros avisos", `NotificationItem`. Aviso de 3 dias: ícone `MonitorOff` em `warning`, título T-07.11, botão "Ver celulares" → `/configuracoes/celular`; um por celular; some sozinho.
- Estados: carregando 3 linhas-esqueleto; vazio "Nenhum aviso. Tudo em ordem."; erro T-00.2.
- Textos: T-07.8 a T-07.11.

### W08 — Atendimento exercício por exercício (celular) · RF-19, RN-12
- Rota: `/atendimento/:id`. Card **#30** (+ **#28**).
- Contrato: celular → `Snapshot` + ops `exercise_mark.set/undo` e `attendance.set` por `POST /sync/push`; computador → `GET /appointments/{id}`, `POST /appointments/{id}/exercise-marks`, `POST /exercise-marks/{uid}/undo`, `PUT /appointments/{id}/attendance`.
- Componentes: Presente/Falta (`aria-pressed`), `ExerciseCheckRow`, `ProgressTag`, `PendingLine`, "Lançar avaliação" (secundário).
- Estados: carregando esqueleto de 4 linhas; vazio T-08.8; falta → caixas travadas + T-08.7; completo → selo T-08.2 + toast T-08.5; desmarcar com completo → T-08.6; falta marcada → toast "Falta registrada. O computador vai lembrar você de remarcar." (decisão 4).
- Sem o botão "Marcar treino como realizado" (CA-19.1). Tablet/computador: largura máx. 640 px.

### W09 — Lançar avaliação pelo celular · CA-11.7
- Rota: `/atendimento/:id/avaliacao`. Card **#31**.
- Contrato: op `assessment.create` em `POST /sync/push`; `Snapshot.measurement_types`.
- Componentes: `Field` com `inputmode=decimal`, data padrão hoje, "Salvar avaliação" fixo no rodapé (`scroll-padding-bottom`).
- Estados: nada preenchido T-09.6; número inválido T-09.7; sucesso T-09.4 / T-09.5. Rascunho cifrado guardado ao travar e devolvido ao destravar.

### W10 — Marcação para conferir (computador) · RF-12, RN-01
- Rota: `/conflitos/:id`. Card **#29**.
- Contrato: `GET /conflicts`, `POST /conflicts/{id}/resolve` (`kept`/`swapped`); `can_swap`; `Dashboard.conflicts_open`.
- Componentes: `PageHeader` com voltar "Avisos", 2 × `VersionCard`, "Manter como está" (dourado), "Trocar pela outra versão" (secundário; `aria-disabled` + T-10.6 visível quando `can_swap=false`).
- Estados: recusada T-10.8 (um cartão, "Entendi"); fim T-10.5 com "Próximo (i de n)". O nome do celular em T-10.3 vem do `Device.name` (renomeável, W13).
- Responsivo: empilha abaixo de 720 px.

### W11 — Faltou, remarcar? (computador) · RF-18, RN-09, RN-E1
- Rota: `/remarcar/:appointmentId`. Card **#34**.
- Contrato: `GET /appointments/{id}/reschedule-suggestions`, `POST /appointments/{id}/reschedule`, `POST /notifications/{id}/dismiss`.
- Componentes: 3 × `SuggestionCard`, grade de 7 dias com `SlotButton` + `Pips`, diálogo T-11.7 (lotado, decisão 3), link "Não vai remarcar" no fim (longe do principal) + confirmação T-11.10 + toast com "Desfazer" 5 s.
- Estados: carregando 3 cartões + grade-esqueleto; sem sugestão T-11.9; fim T-11.8.
- Responsivo: sugestões empilham abaixo de 720 px; agenda vira lista por dia (linhas de 48 px), sem rolagem horizontal; grade com colunas automáticas (mín. 136 px).

### W12 — Configurações › Backup e faixa de alerta (computador) · RF-14, RN-08
- Rota: `/configuracoes/backup` (abas: `/configuracoes/acesso`, `/backup`, `/celular`, `/sistema`). Card **#35**; aba Acesso **#27**; aba Sistema **#37**/**#36**.
- Contrato: `GET /backup`, `PUT /backup/settings`, `POST /backup/run`; `Dashboard.backup_alert` para a faixa.
- Componentes: abas (`role=tablist`, setas ← → Home End), `Field`, linha "Senha do e-mail ✓ Configurada pelo Allan · Trocar" (botão com aspecto de link → W12b), "Último backup que deu certo", "Enviar backup de teste" ("Enviando…"), `AlertBand` global.
- Estados: sem e-mail T-12.9; nunca houve backup T-12.10; teste ok T-12.7; teste falhou T-12.8; salvo T-12.3; e-mail inválido T-12.4; sem senha "Ainda não configurada. Peça ao Allan."; disco T-12.11 (Sistema e Visão geral).
- Faixa: todas as telas do computador, abaixo do letreiro, texto exato T-12.1; não fecha; some depois de um backup bom.

### W12b — Trocar a senha do e-mail (só o Allan) · **ajuste da aprovação 3**
- Diálogo sobre W12. Card **#35**. Contrato: `POST /backup/password` (ADR-0010).
- Passo 1: `RecoveryCodeField` (T-12.19); erro T-12.20; espera RN-04 com o contador do código de recuperação (o mesmo do W06). Passo 2: senha nova com "Mostrar" (T-12.21), o front tira os espaços antes de enviar. Sucesso: fecha, toast T-12.22, foco em "Enviar backup de teste".
- A senha nunca volta do servidor (`app_password_configured` só diz se existe).

### W13 — Configurações › Celular: celulares conectados e renomear · CA-17.4, CA-17.5, RF-13 · **ajuste da aprovação 3**
- Rota: `/configuracoes/celular` (também `target_route` do aviso de 3 dias, com `?celular={id}` para destacar a linha). Card **#27** (lista, desconectar, renomear) + **#33** (3 dias). ~~**#32**/**#37** (endereço, certificado, nome na rede)~~ *superado em 20/12/2026 (nuvem): não há endereço por IP, certificado instalado nem nome na rede; o endereço é o do sistema na internet (HTTPS).*
- Contrato: `GET /devices` (`name`, `last_seen_at`, `last_sync_at`), `DELETE /devices/{deviceId}`, `GET /info`, `GET /system/status`. Renomear: `PATCH /devices/{deviceId}` (ADR-0011).
- Componentes: ~~endereço + "Certificado instalado"~~ (superado, nuvem), lista de `DeviceRow`, `RenameDeviceDialog`, confirmação T-12.14.
- Nome automático (CA-17.5): definido pelo celular ao se registrar (T-12.23; ver G4 sobre o modelo do aparelho). Renomear: 1 a 30 letras, sem repetir (T-12.24 a T-12.26).
- Estados: carregando 2 linhas-esqueleto; vazio "Nenhum celular conectado. Abra o endereço acima no celular e ~~digite o código de acesso.~~ faça login com usuário e senha (a aprovar)."; erro T-00.2; 3 dias T-12.27.

### W14 — Restaurar backup (computador novo) · CA-14.6
- Rota: `/primeira-configuracao/restaurar`. Card **#35**.
- Contrato: `POST /backup/restore`.
- Componentes: passo 1 arquivo (arrastar **ou** "Escolher arquivo"), passo 2 `RecoveryCodeField`, progresso "Restaurando… não desligue o computador".
- Estados: ok T-12.16 (→ W03 com o código do backup); falhou T-12.17 `BKP-201`; código inválido T-12.18. Textos T-12.15.

### W15 — Celular sem conexão (2 min) · CA-16.4 · NET-102 (revisado em 21/12/2026)
- Faixa dentro do atendimento. Card **#37**.

- Contrato: nenhum endpoint novo. O laço de sincronização (`src/lib/sync-loop.js`) conta 2 minutos seguidos sem alcançar o sistema (erro de rede ou resposta 5xx) e então mostra o aviso (`SyncNetNotice`). Some sozinho quando a conexão volta. Não depende de estar na mesma rede nem de o computador estar ligado: o sistema fica na nuvem.
- Componentes: `notice-warning` com o texto do catálogo, "Tentar de novo" (pede ao laço um envio agora, mesmo dentro da espera), código `NET-102`. Sem passos de Wi-Fi.
 main
- Textos: T-15.1.

### W16 — Aviso antes de travar por falta de uso · RN-11, CA-13.2, WCAG 2.2.1 · **ajuste da aprovação 3**
- Card **#27**. Componente `IdleWarningDialog`.
- **Só** antes do bloqueio por falta de uso: computador aos 14 min (T-16.1). Celular: aviso removido em 21/12/2026 (T-16.2). Nunca ao ir para segundo plano ou bloquear a tela (trava na hora).
- **Celular: REMOVIDO em 21/12/2026 por decisão do Allan.** Não há aviso antes de travar no celular (nenhum código desse aviso existia em `src/`). Depois dos 5 min fora, a trava apenas **tranca** a cópia local: esquece a chave de dados da memória (§6), mas **não apaga** a cópia nem a fila.
- Computador: qualquer toque/tecla ou "Continuar usando" zera. Sem resposta: computador chama `POST /auth/lock`.

### W17 — Atualização (computador) e versão nova no celular · CA-15.4, CA-15.5
- Card **#36**.
- Contrato: `GET /health` (versão), `GET /system/status`; resultado lido de `atualizacao-resultado.json` pelo servidor; aviso `update` na central.
- Estados: ok T-17.1; voltou à anterior T-17.2 `UPD-201`; celular T-17.3 (toast discreto ao perceber versão nova).

### Visão geral (computador) — avisos novos
- Card **#29** (T-10.7), **#33** ("Ver todos"), **#35** (faixa), **#37** (T-12.11). Contrato: `GET /dashboard`.

---

## 4. Mapa tela → card do Taiga

| Card | Telas e partes |
| --- | --- |
| **#26** Códigos de erro | Todas as mensagens com "Cód. de erro" (T-00.4, T-03.7, T-10.8, T-12.1, T-12.8, T-12.11, T-12.17, T-15.1, T-17.2). Os códigos dos textos são ilustrativos até `docs/suporte/codigos-de-erro.md` existir |
| **#27** ~~Código de acesso~~ Login por usuário e senha (ADR-0012) | W01, W02 (+ Copiar), W03, W03b, W04, W05c, W06, W16, aba Acesso, W13 (lista, desconectar, **renomear**) |
| **#28** Dados no celular e sincronização | W07, `PendingLine` em W08/W09, contagem da W07b, dados cifrados por trás de W04 |
| **#29** Conflitos | W10, aviso na Visão geral (T-10.7) |
| **#30** Exercício por exercício | W08 |
| **#31** Avaliação pelo celular | W09 |
| **#32** Digital no celular | W05, W05b, W05c; ~~endereço/certificado em W13~~ (superado) |
| **#33** Central de notificações | W07b, W07c, `BellBadge`, **avisos de 3 dias** (computador e celular) |
| **#34** Falta → remarcar? | W11, toast da falta no celular (W08) |
| **#35** Backup por e-mail | W12, **W12b**, W14, `AlertBand`, caminho "Restaurar" do W01 |
| **#36** Atualização por pendrive | W17, aba Sistema (versão) |
| **#37** Avisos de ambiente | W15, aviso DISK (T-12.11), aba Sistema, nome na rede em W13 |
| **#38** Matriz de ambientes | Todas as telas: 320–2560 px, zoom 200%, alto contraste, animações desligadas (RNF-01 a RNF-03, RNF-13, RNF-14) |

---

## 5. Comportamento offline (celular)

| O quê | Como fica |
| --- | --- |
| Sem o computador **não é erro** | Nada de tela vermelha: a marcação aparece na hora + "aguardando envio" (W07), número no sino |
| O que funciona sem o computador (RN-02) | Ver agenda e treinos, marcar e desfazer presença, falta e exercício, lançar avaliação nova, destravar com ~~digital ou código~~ digital ou PIN/padrão do celular (ADR-0009) |
| O que não funciona | Cadastro, remarcação, programação, ver avaliações/evolução → T-00.3, sem botão quebrado: o botão não aparece ou leva à mensagem |
| Guardar | Toda marcação vai para a `outbox` cifrada **antes** de atualizar a tela (RNF-04, RNF-05); sem prazo de validade (RN-03) |
| Enviar | Sozinho quando o computador aparece; lote de até 100 ops; toast T-07.7; "aguardando envio" some item a item |
| Conflito | Resolvido no computador (W10); o celular não mostra conflito |

| 2 min sem alcançar o sistema (rede ou servidor; não depende da mesma rede) | W15 com `NET-102` |
 main
| 3 dias sem enviar (CA-17.4) | Aviso T-07.12 no celular (local) e T-07.11 no computador (servidor); somem no próximo envio |
| ~~Código trocado no computador | O antigo abre o celular até a próxima conexão; aí W05c (CA-13.8)~~ | *Superado em 20/12/2026 (ADR-0012)* |
| Travou no meio | O que estava marcado já está na `outbox`; rascunho da avaliação guardado cifrado; ao destravar volta à mesma tela |
| Dados guardados | Hoje −30 até +14 dias, sem avaliações antigas, até 50 MB (RNF-09); o service worker não guarda resposta da API em cache (`mapa-de-cards.md`, #28) |

---

## 6. Travar no celular e desempenho (RNF-07: 3 s do ícone ao atendimento)

**Travar (CA-13.2, revisado em 20/12/2026 pelo ADR-0009):**

- **Celular (app Android):** a casca nativa trava **ao abrir o app do zero** e **ao voltar depois de mais de 5 min fora do app**. O tempo é medido com `SystemClock.elapsedRealtime`. Voltar antes de 5 min não pede nada.
- Não há trava imediata ao ir para segundo plano nem ao bloquear a tela, e não há contagem de falta de uso no celular. Nada vai para o servidor.
- Ao travar, a casca esconde a `WebView` e pede a digital ou o PIN/padrão do aparelho (ADR-0009 §2). Depois mostra a tela em que a Rosa estava.
- Celular sem bloqueio de tela: abre sem trava e mostra o aviso fixo.
- **Computador:** 15 min sem uso, contados por carimbo de hora (`Date.now()` na última interação: `pointerdown`, `keydown`, `wheel`), não por soma de `setInterval` (o navegador congela timers). Ao voltar de um computador suspenso há mais de 15 min, travar antes de mostrar.
- Computador com mais de uma aba: travar e destravar em todas (`BroadcastChannel`); a sessão do servidor manda de qualquer jeito.

#### Versão anterior (substituída pelo ADR-0009; não usar)

**Travar (CA-13.2, decisão do Allan):**

- `document.visibilityState === 'hidden'` (evento `visibilitychange`, e também `pagehide`) → trava
  **na hora**: grava o que estiver pendente, apaga a chave dos dados da memória e limpa o estado
  ~~decifrado do React. A rota atual e o rascunho cifrado ficam.~~ *Revisado em 20/12/2026: sem criptografia no app. O que o celular apaga da tela e da memória ao travar, e se a cópia local some, fica a decidir (ver §6 do ADR-0002 e a pergunta ao Allan).*
- Exceção: enquanto o pedido de digital (WebAuthn) estiver aberto, ignorar o `hidden` (alguns
  aparelhos escondem a página durante o leitor; sem isso, trava em loop).
- Falta de uso: 5 min (celular) / 15 min (computador) contados por carimbo de hora (`Date.now()` na
  última interação: `pointerdown`, `keydown`, `wheel`), não por soma de `setInterval` (o navegador
  congela timers). Ao voltar de um computador suspenso há mais de 15 min, travar antes de mostrar.
- Computador com mais de uma aba: travar e destravar em todas (`BroadcastChannel`); a sessão do
  servidor manda de qualquer jeito.

**RNF-07 (Allan, 29/11/2026): 3 s do toque no ícone até o atendimento com o horário atual, contando
abertura e desbloqueio, sem contar o tempo da Rosa (encostar o dedo ou digitar).**

| Trecho | Meta | Como |
| --- | --- | --- |
| Toque no ícone → tela travada visível (W05 com o leitor aberto) | ≤ 1,0 s | `LockScreen` no pacote de entrada; o resto em `React.lazy`. Tudo vem do cache do service worker (nenhuma espera de rede ao abrir). Antes de destravar, ler só o store `meta` do Dexie (pequeno); **não** abrir agenda, treinos nem snapshot. Pré-carregar as 2 fontes usadas na tela (Montserrat 800, Manrope 400, `font-display: swap`) |
| Enquanto a Rosa encosta o dedo | não conta | Baixar do cache, em paralelo, o código da tela de atendimento (`modulepreload`), **sem dados** |
| Digital aceita / código digitado → atendimento do horário atual na tela | ≤ 2,0 s | ~~Digital com PRF: chave na hora. Código: PBKDF2 ~0,5–1 s (risco do ADR-0004). Decifrar **primeiro só o dia de hoje** (guardar o snapshot em pedaços por dia), mostrar o horário atual, decifrar o resto depois (`requestIdleCallback`)~~ *Revisado em 20/12/2026: nada é decifrado. Continua valendo carregar primeiro só o dia de hoje e o resto depois (`requestIdleCallback`), para RNF-07. Desbloqueio por senha ou digital: a decidir.* |

- **A forma de medir RNF-07 que vale é a do ADR-0009 §6** (revisado em 20/12/2026; antes citava §4) (gravação de tela desde o toque no ícone, frio e quente; `app-start` não conta a abertura do navegador). ~~Código: iterações calibradas por celular (ADR-0009).~~ Marcas auxiliares com `performance.mark`: `app-start` (primeiro script), `lock-visible`, `unlock-input`
  (quando a Rosa terminou), `atendimento-visible`. RNF-07 = (`lock-visible` − `app-start`) +
  (`atendimento-visible` − `unlock-input`) ≤ 3 s no celular de referência (Android 10, 2 GB).
- Esqueleto do atendimento aparece em até 400 ms depois de destravar (Doherty), se o resto atrasar.
- Observação para o tech-lead: o ADR-0004 ainda cita "RNF-07 (2 s)"; o requisito agora é 3 s. *(Revisado em 20/12/2026: o ADR-0004 foi superado.)*

---

## 7. Comportamento responsivo (resumo)

| Largura | Comportamento |
| --- | --- |
| 320–760 px | Modo celular (`App.jsx`); cabeçalho preto fixo + `ConnectionIndicator`; ação principal na metade de baixo; botões de largura total; sem rolagem horizontal (RNF-01) |
| 761–1365 px | Computador com barra lateral; grupos lado a lado só com ≥ 720 px de área útil (container query) |
| 1366 × 768 | Referência do notebook; zoom 200% = comportamento de 683 px (empilhado) |
| até 2560 px | Conteúdo limitado a `--content-max` (1160 px); diálogos 460 px |

---

## 8. Acessibilidade obrigatória no front (WCAG 2.2 AA, RNF-13)

1. Botão indisponível = `aria-disabled="true"` + motivo **visível** ligado por `aria-describedby`
   (continua focável). Nunca explicação só em tooltip.
2. Uma região `aria-live="polite"` única no app para avisos curtos, "Código copiado.", "Supino reto
   feito. 2 de 4 exercícios.", resultado do backup de teste. Contagens (espera, W16) anunciam só
   início e fim.
3. Caixa de exercício: checkbox nativo no `label` da linha inteira; borda `text-muted` 2 px; feito =
   riscado + `text-muted`, sem `opacity`.
4. Códigos: campo único, colar liberado, gerenciador de senhas (`autocomplete` + `username` oculto),
   "Mostrar". Recuperação aceita colar, maiúsculas e traços automáticos.
5. `CopyButton`: nome acessível começa pelo texto visível; anúncio pela região única; 44 px.
6. Cabeçalho e rodapé fixos: `scroll-padding-top`/`-bottom` com a altura deles (2.4.11).
7. Abas com `role=tablist/tab/tabpanel`, `aria-selected`, `aria-controls`, setas ← →, Home, End.
8. Diálogos nativos (`dialog.showModal()`): foco no primeiro campo ou na ação segura; Esc fecha
   (exceto W16); foco volta a quem abriu.
9. Ordem do foco = ordem visual; ao concluir conflito/remarcação/renomear/trocar senha, foco no
   próximo passo indicado.
10. Cor nunca é o único sinal (Vaga/Lotado, conectado/sem computador, feito, 3 dias, Copiado).
11. Alvos ≥ 44 px (48 px recomendado no celular); `lang="pt-BR"`.
12. `prefers-reduced-motion: reduce` desliga transições e o giro; `forced-colors: active` com bordas
    `CanvasText` e foco/seleção `Highlight` (RNF-03).
13. `LockScreen` deixa o conteúdo de baixo `inert` (leitor de tela não lê dados com o app travado).

O QA repete tudo na tela implementada com axe, teclado, TalkBack/VoiceOver e NVDA.

---

## 9. Ícones (Lucide, `lucide-react`)

`Fingerprint`, `Lock`, `Eye` / `EyeOff`, `Copy`, `Check`, `X`, `Clock`, `MonitorCheck`,
`MonitorOff`, `Bell`, `TriangleAlert`, `Info`, `ArrowLeftRight` (conflito), `Undo2` (falta a
remarcar), `RotateCw` (procurar de novo), `Mail`, `Plus`, `Pencil` (renomear), `Smartphone`,
`ArrowLeft`, `ChevronRight`. Tamanho 20 px (64 px na digital do W05), `stroke-width` 2,
`aria-hidden="true"`, sempre com texto ao lado. Licença ISC (já registrada no projeto).

---

## 10. Lacunas de contrato — RESOLVIDAS (tech-lead, 29/11/2026: ADR-0009, 0010, 0011, openapi 1.2.0)

G1 → `PATCH /devices/{deviceId}`; G2 → `Notification.kind=device_stale`, resolvido pelo `GET /sync/snapshot`; G3 → `POST /backup/password` (e `PUT /backup/settings` sem senha); G4 → `POST /devices {platform}` gera "Android"/"iPhone"; G5 → 3 s em todos os ADRs. A tabela abaixo fica como histórico; vale o contrato.


Os ajustes da aprovação 3 pedem coisas que o `openapi.yaml` ainda não tem. O design está pronto; o
front não deve inventar rota.

| # | Falta | Requisito | Sugestão (decisão do tech-lead) | Card |
| --- | --- | --- | --- | --- |
| G1 | Renomear celular | CA-17.5 | `PATCH /devices/{deviceId}` `{ name }` (1–30 caracteres, único) | #27 |
| G2 | Aviso "celular 3 dias sem enviar" no computador | CA-17.4 | `Notification.kind` novo (ex.: `device_stale`), `requires_action=true`, `ref_id` = device, `target_route=/configuracoes/celular?celular={id}`; criado por job quando `last_sync_at` > 72 h, resolvido no próximo `POST /sync/push` | #33 (+#28) |
| G3 | "Trocar" a senha do e-mail só com o código de recuperação | Decisão do Allan (RNF-SEG-05) | `PUT /backup/settings` exige `recovery_code` quando vier `app_password` (ou rota própria `POST /backup/password`); mesmo contador de espera do `/auth/recover` | #35 |
| G4 | Nome automático do celular | CA-17.5 | `POST /devices.name` passa a ser preenchido pelo celular, sem perguntar. No Chrome Android o modelo vem por `navigator.userAgentData.getHighEntropyValues(['model'])` e chega como **código** (ex.: `SM-A125M`), não "Android"; o Safari não informa o modelo (só "iPhone"). Ver pergunta 2 do §11. Alinhar `maxLength` 60 do contrato com os 30 da tela | #27 |
| G5 | ADR-0004 ainda cita RNF-07 de 2 s | RNF-07 | Atualizar o texto para 3 s com desbloqueio | #28/#32 |

---

## 11. Respostas do Allan (29/11/2026)

1. Manter "sincroniza" nos dois avisos de 3 dias (T-07.11 e T-07.12): "Este celular não sincroniza há 3 dias".
2. Nome automático: "Android" ou "iPhone", com opção de renomear (G4 resolvido: sem ler o modelo).
3. Depois de copiar o código de recuperação, mostrar a linha de apoio de T-02.10.
