# Pacote para o front — rodada "robustez" (W01–W17) + Painel administrativo (W18–W22)

> *Revisado em 20/12/2026 (nuvem): ADR-0012 trocou o código de acesso por usuário e senha. As telas de código e as rotas `/auth/*` de código estão riscadas como superadas; a redação de cada tela é a aprovar pelo Allan.*

> **Nota de 20/12/2026:** o sistema agora roda na nuvem (Oracle, HTTPS pelo Caddy). Não vale mais "rede local", "computador ligado", nome fixo nem pendrive. Ver ADR-0001, 0002, 0013.

> **Revisão de 23/12/2026 (docs, #133):** superados marcados (código de acesso, e-mail de backup, alerta de backup e disco só no painel admin pela decisão (f), certificado e IP). Itens que dependem de decisão do Allan estão em `docs/handoff/pendencias-de-decisao.md`. Textos novos ficam a aprovar pelo Allan.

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
| Desenho de cada tela | `wireframes/telas-rodada-2.md` (W01–W17); painel administrativo W18–W22 descrito só aqui (§3, sem wireframe ainda) | Mobile first; o computador vem descrito embaixo de cada tela |
| Visual de referência | `prototipo/index.html` (acesso de demonstração; o código `RM-482915` foi superado) | Classes com os mesmos nomes de `src/styles` (`btn`, `tag`, `notice`, `m-head`…). Não é código de produção: é a referência de visual e de comportamento |
| Textos finais | `textos-da-interface.md` (IDs `T-xx.y`) | Copiar exatamente. Caixa alta só por CSS (`text-transform`) |
| Fluxos e requisito de cada passo | `fluxos.md` (F1–F13; painel F14–F19) | — |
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
| Erro | `--danger` / `--danger-soft`; `--on-danger` | Falta, Lotado (faixa de alerta de backup: só no painel admin, decisão (f)) |
| Informação | `--info` / `--info-soft` | Falta a remarcar, ~~sem e-mail de backup~~ *(superado, ADR-0014)* |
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

| `BiometricPrompt` | W05, W05b | leitor aberto · falhou (T-05.5) · ~~indisponível por IP (T-05.6)~~ *(superado, sem IP na nuvem)* | Botão "Usar a senha" sempre visível (aprovado em 21/12/2026; antes "Usar o código") |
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
| ~~`ChangeMailPasswordDialog`~~ | ~~W12b~~ *(superado em 21/12/2026, ADR-0014: sem senha de e-mail)* | passo 1 código de recuperação · espera (RN-04) · passo 2 senha nova · sucesso T-12.22 | `autocomplete=new-password` + `username` oculto (e-mail do backup); "Mostrar"; aceita colar com espaços |
| `Sheet` (folha inferior) | W07, W04 "Esqueci" | aberta · fechada | Fecha com Esc e com o mesmo botão; foco volta a quem abriu |
| `AdminCard` (lista em cartões, celular) | W18, W19, W20 | normal · foco · ação aberta ("Mais ações") · vazio · carregando (esqueleto) | `article` com nome como título; `dl` com papel, último acesso e estado; ações com 48 px e nome completo ("Redefinir senha de Maria") |
| `AdminTable` (computador) | W18, W19, W20 | cabeçalho fixo na rolagem · linha normal · carregando | `table` com `caption` oculta visualmente ("Usuários cadastrados"), `th scope="col"`; sem colunas que só aparecem por cor |
| `FilterBar` | W19, W20 | aberta (computador, na linha) · recolhida em folha (celular, com "Filtrar · 2 filtros") · erro de data (fim antes do início) | `form` com rótulo visível em cada campo; "Aplicar filtros" é o único botão dourado |
| `UserStateTag` | W18 | Ativo (`success`, `UserCheck`) · Bloqueado (`danger`, `Lock`) · Troca de senha pendente (`warning`, `KeyRound`) · Desativado (`text-muted`, `UserX`) | Texto sempre visível; a cor é o segundo sinal |
| `OneTimeSecret` | W18c | senha exibida · copiada ("Copiada ✓", 2 s) · caixa marcada (libera Fechar) · falha ao copiar | `code` com `translate="no"`; sem `input`, sem `autocomplete`, fora de URL, toast e log; some ao fechar |
| `HealthCard` | W21 | valor · "Ainda não ligado" (neutro, `Clock`) · alerta (`danger`, `TriangleAlert`) · carregando | `section` com título; valor em texto, não só em ícone |
| `ErrorRow` | W20 | fechada · aberta ("Ver detalhes" / "Esconder detalhes") | `button` com `aria-expanded` e `aria-controls`; código como texto, não como cor |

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

### W02 — Seus códigos (uma única vez) · CA-13.1, RN-05 · **ajuste da aprovação 3** — *histórico: superado pelo ADR-0012 (senha provisória, a desenhar)*
- Rota: continua em `/primeira-configuracao` (passo 2). Card **#27**.
- Contrato: ~~resposta do `POST /auth/setup`~~ *(superado, ADR-0012: senha provisória mostrada uma vez; a aprovar)* (os dois códigos só nela; não guardar no front depois de sair da tela). Variante "código novo": resposta de `POST /auth/recover` (W06) ou `POST /auth/access-code/rotate` (Acesso).
- Componentes: `notice-warning` (T-02.4), 2 × (`CodeDisplay` + `CopyButton`), caixa "Anotei…", botão "Continuar" (`aria-disabled` até marcar, motivo T-02.8 visível e ligado por `aria-describedby`), diálogo de saída T-02.6.
- Comportamento do Copiar (Allan, 29/11/2026): `navigator.clipboard.writeText(código sem espaços)`; o computador abre por `localhost`/HTTPS (contexto seguro). Rótulo "Copiado ✓" por 2 s (timer reinicia a cada clique). Falhou → T-02.10. **Copiar não marca a caixa nem libera o Continuar.** Sem "Imprimir".
- Estados: sucesso = anilha "Tudo pronto" + "Configurar backup" (F1); sair sem marcar = T-02.6.
- Textos: T-02.4 a T-02.10.
- Responsivo: blocos empilhados; ≥ 720 px lado a lado. O Copiar desce para baixo do código quando falta espaço (flex-wrap).

### W03 / W03b — Sistema travado e espera (computador) · CA-13.2, CA-13.4, RN-04 — *o campo de código é superado (ADR-0012); a trava por 15 min segue*
- Sobreposição `LockScreen` sobre a rota atual (não é rota). Card **#27**.
- Contrato: ~~`POST /auth/unlock`~~ *(superado: login por senha, a aprovar)* (429 com `retry_after_seconds` → `WaitCountdown`); ~~`GET /auth/status` ao recarregar a página.~~
- Componentes: ~~`AccessCodeField`~~ campo de senha (a aprovar), botão "Abrir" ("Conferindo…" ≤ 1 s), link-botão "Esqueci o código" → W06 (sempre ativo, inclusive na espera).
- Estados: erro 1º–4º T-03.4; 5º T-03.4b; incompleto T-03.5 (não conta como erro); espera T-03.6; falha inesperada T-03.7 `AUTH-901`; sucesso = some a sobreposição, mesma tela e rascunho.
- Textos: T-03.1 a T-03.8.
- *Superado no computador em 23/12/2026 (T-30): a trava de 15 min não mostra mais esta tela; encerra a sessão e leva ao login com "Usuário bloqueado por ociosidade."*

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

### W06 — Esqueci o código: código de recuperação (computador) · CA-13.5 — *superado (ADR-0012 e ADR-0014); histórico*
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
- Componentes: abas (`role=tablist`, setas ← → Home End), `Field`, ~~linha "Senha do e-mail ✓ Configurada pelo Allan · Trocar" (botão com aspecto de link → W12b)~~ *(superado, ADR-0014)*, "Último backup que deu certo", "Enviar backup de teste" ("Enviando…"), ~~`AlertBand` global~~ (superado, decisão (f)).
- Estados: ~~sem e-mail T-12.9~~; nunca houve backup T-12.10; teste ok T-12.7; teste falhou T-12.8; salvo T-12.3; ~~e-mail inválido T-12.4~~; sem senha "Ainda não configurada. Peça ao Allan."; disco T-12.11 (só no painel admin, decisão (f); não aparece na Visão geral).
- Faixa de alerta: **superada pela decisão (f)**. O alerta de backup e o de disco ficam só no painel admin (`/admin`, Saúde do sistema, T-22.5), e não nas telas da Rosa. O texto exato T-12.1 segue valendo para o painel. (Antes: faixa em todas as telas do computador, não fechava, sumia após um backup bom.)

### ~~W12b — Trocar a senha do e-mail (só o Allan) · **ajuste da aprovação 3**~~ *(superado em 21/12/2026: backup em outra hospedagem, ADR-0014)*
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
- Componentes: passo 1 arquivo (arrastar **ou** "Escolher arquivo"), passo 2 `RecoveryCodeField`, progresso "Restaurando… não desligue o servidor".
- Estados: ok T-12.16 (→ W03 com a chave do backup, ADR-0014); falhou T-12.17 `BKP-201`; código inválido T-12.18. Textos T-12.15.

### W15 — Celular sem conexão (2 min) · CA-16.4 · NET-102 (revisado em 21/12/2026)
- Faixa dentro do atendimento. Card **#37**.

- Contrato: nenhum endpoint novo. O laço de sincronização (`src/lib/sync-loop.js`) conta 2 minutos seguidos sem alcançar o sistema (erro de rede ou resposta 5xx) e então mostra o aviso (`SyncNetNotice`). Some sozinho quando a conexão volta. Não depende de estar na mesma rede nem de o computador estar ligado: o sistema fica na nuvem.
- Componentes: `notice-warning` com o texto do catálogo, "Tentar de novo" (pede ao laço um envio agora, mesmo dentro da espera), código `NET-102`. Sem passos de Wi-Fi.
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

### Painel administrativo (só superuser) — W18 a W22 · card **#72** · desenho de 20/12/2026

Decisões de desenho (para o Allan aprovar, ver §12 e as perguntas no retorno):

- **Endereço:** mesmo sistema, rota `/admin`, só papel `superuser` (decidido). Quem não é superuser
  recebe a mesma tela "Página não encontrada" das outras rotas, e não o 403 cru: a spec diz que a Rosa e
  a nutricionista não sabem que o painel existe.
- **Funciona no celular:** sim (mobile first). Mesmas rotas e mesmos dados; as listas viram cartões
  (`AdminCard`), sem tabela com rolagem horizontal (RNF-01). Motivo: o Allan atende de qualquer lugar e o
  sistema agora roda na nuvem (ADR-0001, revisão de 20/12/2026), então não depende do computador do
  estúdio. O `App.jsx` já abre `/admin/*` fora do ramo do celular para o superuser (ver §13.1).
- **`/admin` abre em "Saúde do sistema"** (W21): a primeira pergunta do Allan é "está tudo bem?".
- **Senha provisória** aparece uma única vez (W18c), com copiar e caixa de confirmação; nunca é
  guardada, repetida em lista ou escrita em URL.
- **Sem dado de saúde, sem aluno, sem agenda:** o painel só lê registros, acessos e o estado do servidor.
- Textos: T-18 a T-22. Fluxos: F14 a F19. Estados vazio, carregando e erro estão em cada tela e no §3.

**Rotas:** `/admin` (redireciona para `/admin/saude`) · `/admin/saude` · `/admin/usuarios` (criar e
editar em diálogo, na própria lista) · `/admin/erros` · `/admin/auditoria`.

**Medidas:** igual ao resto do pacote. Botão principal 48 px; ações de linha 44 px no mínimo (48 px no
celular); diálogo `min(460px, 100vw − 32px)`; no celular o diálogo ocupa a tela toda (100dvh) e as ações
ficam no rodapé fixo com `scroll-padding` (§8.6).

### W18 — Usuários: lista · spec item 3 (Lista) · `GET /admin/users`
- Rota: `/admin/usuarios`. Card **#72**.
- Contrato: `GET /admin/users` → `AdminUserList` (`id`, `username`, `name`, `role_code`, `contact`, `active`, `last_login_at`, `state`). O `state` vem calculado pelo servidor: inativo > bloqueado > troca pendente > ativo. Sem hash de senha.
- Componentes: `PageHeader` (faixa "Administração"); botão **Novo usuário** (`UserPlus`), o único dourado da tela. Lista: computador `AdminTable` (Nome, Usuário, Papel, Último acesso, Estado, Ações); celular `AdminCard` por pessoa. Na linha: **Editar** (secundário) e **Mais ações** (abre uma folha com botões: Desbloquear só se bloqueado · Redefinir senha · Excluir, separado por régua). Assim cada linha tem no máximo 2 botões visíveis (Hick).
- Estado (`UserStateTag`): Ativo (`success`, `UserCheck`) · Bloqueado (`danger`, `Lock`) · Troca de senha pendente (`warning`, `KeyRound`) · Desativado (`text-muted`, `UserX`). Sempre com texto.
  - Mapeamento do `state` (o servidor calcula; a prioridade é de cima para baixo): `inativo` → Desativado · `bloqueado` → Bloqueado · `troca_pendente` → Troca de senha pendente · `ativo` → Ativo.
  - Mapeamento do papel (`role_code`): `personal` → Personal · `nutritionist` → Nutricionista · `superuser` → Administrador. O código nunca aparece na tela.
  - Os botões **Desbloquear** (em Mais ações) e a folha "Mais ações" seguem o `state`, não o contrário.
- **Regra do último administrador (para a tela desabilitar antes):** a pessoa é `superuser`, está ativa, e é a única com esse papel e ativa (contar na lista: `role_code = superuser` e `active = true`). O servidor recusa mesmo assim (T-19.11b).
- Último acesso: data `dd/mm/aaaa hh:mm` com `.num`; nunca entrou: "Nunca entrou" (T-19.4).
- Estados: carregando = esqueleto de 4 linhas ou cartões (sem spinner dentro de cartão); vazio = T-19.13 com botão "Novo usuário"; erro = T-00.2 + "Tentar de novo" + T-00.4 `ERRO-500` *[DECISÃO PENDENTE DO ALLAN: fora do catálogo RN-06]*; sucesso = toast da ação (T-19.9, T-19.10, T-19.12) e a linha muda na hora.
- Textos: T-18.2, T-19.1 a T-19.4, T-19.13, T-19.16.
- Responsivo: 360 px = cartões empilhados, botão "Novo usuário" em largura total no topo; ≥ 761 px = tabela dentro de `--content-max`.

### W18b — Novo usuário (diálogo) · spec item 3 (Criar) · `POST /admin/users`
- Componentes: `Field` ×4 — **Nome** (obrigatório) · **Usuário** (obrigatório; mínimo 3 caracteres, só letras, números, `.`, `_` ou `-`; o servidor põe em minúsculas; `autocomplete="off"`, `autocapitalize="none"`, `spellcheck="false"`) · **Papel** (obrigatório; `select` com Personal, Nutricionista, Administrador; padrão Personal) · **Contato** (opcional, até 120 caracteres; telefone ou e-mail). Botões: **Criar usuário** (dourado; `aria-disabled` durante o envio) e Voltar.
- Erros: junto ao campo, com `aria-invalid` e `aria-describedby` (T-19.5). Usuário já existente = resposta 409 com "Já existe um usuário com este login." no campo Usuário. Nome vazio = 422 "Informe o nome completo.".
- Sucesso: troca o diálogo para W18c na mesma janela (não fecha e reabre).
- Esc com dados digitados: pergunta antes de descartar (T-19.14); vazio: fecha direto.
- Estados: carregando ("Criando…" no botão); erro de rede = T-00.2 com `ERRO-500`, dados mantidos.
- Responsivo: celular = tela cheia, campos de largura total, botão principal no rodapé.

### W18c — Senha provisória, mostrada uma vez · spec item 3 · `AdminUserCreated.temporary_password`
- Aparece depois de **Criar usuário** (W18b) e de **Redefinir senha** (W18d). Vem só nessa resposta.
- Componentes: `notice-warning` com T-19.6 (Anote ou copie agora); `OneTimeSecret`: senha em `code` com 4 grupos de 4 separados por hífen, `nowrap` em cada grupo, tamanho do passo de 23 px da escala de `--fs-*` (§1), `tabular-nums`; **Copiar senha** (`CopyButton`, 48 px); caixa **Já copiei ou anotei a senha**; **Fechar** (`aria-disabled` até marcar, motivo visível T-19.6).
- Copiar: `navigator.clipboard.writeText` copia a senha **com os hífens**, do jeito que aparece na tela (é assim que ela é passada à pessoa). Anúncio na região `aria-live` única: "Senha copiada." (nunca a senha em voz alta).
- Sair sem marcar (Esc, X ou voltar): T-19.7; "Voltar e copiar" volta à senha.
- Proteção: sem `input`, `autocomplete` desligado, sem ir para toast, histórico de rota, URL nem log do front. Ao fechar, o estado é zerado.
- Estados: sucesso = esta própria tela; falha ao copiar = T-19.6 ("Selecione a senha e anote à mão"); se a resposta chegar sem a senha = T-19.15 (sugere redefinir).
- Responsivo: celular = tela cheia; a senha quebra em 2 linhas de 2 grupos (cada grupo sem quebra).

### W18d — Editar, desbloquear e redefinir senha · spec item 3 (Alterar)
- **Editar** (diálogo): `PUT /admin/users/{id}` → `AdminUserUpdateInput` (nome, contato, papel, ativo). Campos iguais aos de W18b mais o interruptor **Pessoa ativa** (checkbox com rótulo; apoio T-19.10 sobre revogar sessões). Papel e "Pessoa ativa" ficam **desabilitados** com motivo visível quando a pessoa é você ou o último administrador (T-19.11a/b). Botões: **Salvar alterações** / Voltar. Sucesso: toast T-19.10.
- **Desbloquear** (sem confirmação; reversível): `POST /admin/users/{id}/unlock`. Sucesso: toast T-19.9, linha vira "Ativo". Falha: T-00.2 + `ERRO-500`.
- **Redefinir senha** (confirmação): `POST /admin/users/{id}/reset-password`. Diálogo T-19.8 com "Redefinir senha" e "Voltar" (foco em **Voltar**, a ação segura). Sucesso: abre W18c. A resposta revoga as sessões da pessoa.
- Estados: salvando ("Salvando…", aria-disabled); erro junto ao formulário; sucesso no toast.
- Responsivo: celular = diálogo em tela cheia; ações no rodapé.

### W18e — Excluir ou desativar · spec item 3 (Excluir) · `DELETE /admin/users/{id}` → `AdminDeleteResult`
- Ação só em **Mais ações**, separada por régua, nunca ao lado de Editar. Usa `ConfirmDialog` (foco em **Voltar**).
- Texto de confirmação (T-19.17, decisão de 22/12/2026; substitui o T-19.12): diz a consequência antes e pede para digitar o usuário: a pessoa perde o acesso agora e, se tiver histórico, só é **desativada** com o histórico guardado. Não há desfazer no servidor, por isso a confirmação é o cuidado.
- Resultado: `deleted = true` → toast "foi excluída"; `deactivated = true` → toast "tinha histórico, foi desativada". A lista atualiza.
- Você ou o último administrador: "Excluir" desabilitado com motivo (T-19.11c/b).
- Estados: excluindo ("Excluindo…"); erro = T-00.2 + `ERRO-500`.
- Responsivo: diálogo 460 px no computador; tela cheia no celular com "Excluir" acima de "Voltar" e distância ≥ 16 px.

### W19 — Auditoria · spec item 4 · `GET /admin/audit`
- Rota: `/admin/auditoria`. Card **#72**.
- Contrato: `GET /admin/audit?action=&user=&from=&to=&limit=50&offset=` → `AdminAuditList`. Campos mostrados: data e hora · quem (nome e papel) · ação · alvo · detalhe. O endereço de origem (`ip`) **não** aparece na lista; fica só no detalhe (resposta 4 do Allan, 22/12/2026).
- Filtros exatos no servidor: **Ação** é `select` com os valores de T-20.5 (o filtro envia o código, não o nome) · **Pessoa** é `select` alimentado por `GET /admin/users` (o filtro compara o nome de usuário exato) · **De** e **Até** `type="date"`; **Aplicar filtros** (dourado) e **Limpar filtros**. Lista: `AdminTable` (computador) ou `AdminCard` (celular). Paginação: **Mostrar mais registros** (+50), sem números de página.
- Celular: os filtros recolhem numa folha ("Filtrar · 2 filtros"), e a contagem é anunciada ao aplicar.
- Estados: carregando = esqueleto; vazio = T-20.3; erro = T-00.2 + `ERRO-500`; "Mostrar mais" com "Carregando…" (T-20.4).
- Rodapé fixo (T-20.6): sem senha, CPF nem dado de saúde; guardado por 180 dias.
- Responsivo: 360 px cartões; ≥ 761 px tabela. Sem rolagem horizontal.

### W20 — Erros · spec item 1 · `GET /admin/errors`
- Rota: `/admin/erros`. Card **#72** (e **#26** para os códigos).
- Contrato: `GET /admin/errors?code=&user=&from=&to=&limit=&offset=` → `AdminErrorList` (`id`, `at`, `code`, `request_id`, `user_id`, `username`, `role_code`, `route`, `status`, `detail`).
- Componentes: `FilterBar` (**Código**: campo de texto com filtro **exato** (ex.: `AUTH-306`, `BKP-101`), dica "Ex.: AUTH-306", sem busca por prefixo · **Pessoa**: `select` com o nome de usuário exato, como em W19 · **De** · **Até**). Linha `ErrorRow`: código como texto em etiqueta neutra; "dd/mm/aaaa às hh:mm · Nome (papel) · tela"; **Ver detalhes** (`aria-expanded`). Detalhe aberto: "Número do pedido" + `CopyButton` (**Copiar número do pedido**, anúncio "Número copiado."), "Resposta do sistema: {status}", "Mensagem: {detalhe}". Rodapé T-21.6 (180 dias; sem senha, CPF nem dado de saúde).
- Não há rota de detalhe no servidor: o detalhe abre dentro da lista, com o que a lista já traz (resposta 5 do Allan, 22/12/2026).
- Estados: carregando = esqueleto de linhas; vazio = T-21.3; erro = T-00.2 + `ERRO-500`; sem rota informada = "Tela não informada".
- Responsivo: 360 px cartões; o código fica na primeira linha, sempre visível; ≥ 761 px lista larga.

### W21 — Saúde do sistema · spec item 2 · `GET /admin/health` → `AdminHealth`
- Rota: `/admin/saude`. Card **#72**. Entrada padrão do painel.
- Componentes: `HealthCard` em grade: **Versão instalada** (`version`) · **Espaço livre no disco** (`disk_free_bytes` em GB) · **Banco de dados** (`db_size_bytes` em MB) · **Último backup** (`last_backup`) · **Última sincronização com o celular** (`last_sync`). Backup falhou: faixa `danger` com T-22.5, código `BKP-xxx` e link **Ver erros** (abre W20 com o código exato da falha, ex.: `BKP-101`, já no filtro).
- Dados ainda não existentes (`last_backup` e `last_sync` nulos, como diz o contrato): T-22.4 e T-22.6 "Ainda não ligado", com ícone `Clock` e cor neutra. **Não** é alarme.
- **Atualizar** (`RotateCw`) → "Atualizado às hh:mm" (T-22.7). Não atualiza sozinho (sem tráfego extra no 4G).
- Estados: carregando = 5 cartões em esqueleto; erro = T-00.2 + `ERRO-500`; sucesso = valores. Não há tela vazia: o servidor sempre responde.
- Responsivo: 360 px uma coluna; ≥ 720 px duas colunas; o aviso de backup fica no topo.

### W22 — Entrada e menu (só superuser)
- **Computador:** grupo **Administração** na barra lateral, **só para `superuser`** (menu por papel, resposta 2 do Allan: o superuser não vê Configurações nem os itens da Rosa), com 4 itens: Saúde do sistema (`HeartPulse`), Usuários (`UserCog`), Erros (`TriangleAlert`), Auditoria (`ScrollText`). Os demais papéis não veem o grupo nem o texto (a API também recusa).
- **Celular:** o app não tem menu. O superuser cai em `/admin` ao abrir o app (página inicial dele) e tem um link "Administração" no cabeçalho do atendimento, visível só para o superuser (resposta 2 do Allan, 22/12/2026). A tela inicial do painel no celular tem 4 botões em grade 2 × 2 (`nav`, o atual com `aria-current`), sem rolagem horizontal.
- Sessão do painel vencida: T-18.3 com **Entrar de novo** (volta ao painel depois de entrar). A sessão mais curta que a do app ainda não aparece no servidor; até confirmar, a tela usa a mesma regra do app (**[DECISÃO PENDENTE DO ALLAN: duração da sessão do painel]**; sem 2FA por ora, resposta 3 do Allan).
- Ação recusada pela API (403): T-18.4 (AUTH-306).
- Outro papel em `/admin/*`: "Página não encontrada" (texto existente em `App.jsx`), sem mencionar o painel.
- Textos: T-18.1 (menu), T-18.3, T-18.4.
- Responsivo: grupo da barra lateral recolhe como os demais; no celular, só a grade de 4 botões.

**Revisão:** as telas W18 a W22 ainda não têm wireframe próprio nem protótipo (não gerados nesta rodada, conforme pedido). O §12 traz o checklist que o QA e o front devem conferir.

---

## 4. Mapa tela → card do Taiga

| Card | Telas e partes |
| --- | --- |
| **#26** Códigos de erro | Todas as mensagens com "Cód. de erro" (T-00.4, T-03.7, T-10.8, T-12.1, T-12.8, T-12.11, T-12.17, T-15.1, T-17.2). Os códigos dos textos são ilustrativos até `docs/suporte/codigos-de-erro.md` existir |
| **#27** ~~Código de acesso~~ Login por usuário e senha (ADR-0012) | W01, W02 (+ Copiar), W03, W03b, W04, W05c, W06, W16, aba Acesso, W13 (lista, desconectar, **renomear**) |
| **#28** Dados no celular e sincronização | W07, `PendingLine` em W08/W09, contagem da W07b |
| **#29** Conflitos | W10, aviso na Visão geral (T-10.7) |
| **#30** Exercício por exercício | W08 |
| **#31** Avaliação pelo celular | W09 |
| **#32** Digital no celular | W05, W05b, W05c; ~~endereço/certificado em W13~~ (superado) |
| **#33** Central de notificações | W07b, W07c, `BellBadge`, **avisos de 3 dias** (computador e celular) |
| **#34** Falta → remarcar? | W11, toast da falta no celular (W08) |
| **#35** ~~Backup por e-mail~~ Backup em outra hospedagem (ADR-0014) | W12, ~~**W12b**~~, W14, `AlertBand`, caminho "Restaurar" do W01 |
| **#36** Atualização (pendrive descartado; caminho na nuvem a definir, decisão pendente) | W17, aba Sistema (versão) |
| **#37** Avisos de ambiente | W15, aviso DISK (T-12.11, só no painel admin), aba Sistema |
| **#38** Matriz de ambientes | Todas as telas: 320–2560 px, zoom 200%, alto contraste, animações desligadas (RNF-01 a RNF-03, RNF-13, RNF-14) |
| **#72** Painel administrativo | W18 a W18e (Usuários), W19 (Auditoria), W20 (Erros), W21 (Saúde do sistema), W22 (menu e entrada). Só `superuser`; depois do portal da nutricionista (spec) |

---

## 5. Comportamento offline (celular)

| O quê | Como fica |
| --- | --- |
| Sem o computador **não é erro** | Nada de tela vermelha: a marcação aparece na hora + "aguardando envio" (W07), número no sino |
| O que funciona sem o computador (RN-02) | Ver agenda e treinos, marcar e desfazer presença, falta e exercício, lançar avaliação nova, destravar com ~~digital ou código~~ digital ou PIN/padrão do celular (ADR-0009) |
| O que não funciona | Cadastro, remarcação, programação, ver avaliações/evolução → T-00.3, sem botão quebrado: o botão não aparece ou leva à mensagem |
| Guardar | Toda marcação vai para a `outbox` cifrada **antes** de atualizar a tela (RNF-04, RNF-05); sem prazo de validade (RN-03) |
| Enviar | Sozinho quando a conexão com o sistema volta; lote de até 100 ops; toast T-07.7; "aguardando envio" some item a item |
| Conflito | Resolvido no computador (W10); o celular não mostra conflito |

| 2 min sem alcançar o sistema (rede ou servidor; não depende da mesma rede) | W15 com `NET-102` |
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
- **Computador:** 15 min sem uso, contados por carimbo de hora (`Date.now()` na última interação: `pointerdown`, `keydown`, `wheel`), não por soma de `setInterval` (o navegador congela timers). Ao voltar de um computador suspenso há mais de 15 min, travar antes de mostrar. Decisão do Allan (23/12/2026): travar é encerrar a sessão e ir para o login com "Usuário bloqueado por ociosidade." (T-30), sem tela de senha.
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
| Digital aceita / código digitado → atendimento do horário atual na tela | ≤ 2,0 s | ~~Digital com PRF: chave na hora. Código: PBKDF2 ~0,5–1 s (risco do ADR-0004). Decifrar **primeiro só o dia de hoje** (guardar o snapshot em pedaços por dia), mostrar o horário atual, decifrar o resto depois (`requestIdleCallback`)~~ *Revisado em 20/12/2026: nada é decifrado. Continua valendo carregar primeiro só o dia de hoje e o resto depois (`requestIdleCallback`), para RNF-07. Desbloqueio por senha ou digital: decidido (ADR-0015, com senha como alternativa).* |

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
| G3 | "Trocar" a senha do e-mail só com o código de recuperação | Decisão do Allan (RNF-SEG-05) | `PUT /backup/settings` exige `recovery_code` quando vier `app_password` (ou rota própria `POST /backup/password`); ~~mesmo contador de espera do `/auth/recover` | #35~~ *(G3 superado em 21/12/2026, ADR-0014: sem e-mail de backup)* |
| G4 | Nome automático do celular | CA-17.5 | `POST /devices.name` passa a ser preenchido pelo celular, sem perguntar. No Chrome Android o modelo vem por `navigator.userAgentData.getHighEntropyValues(['model'])` e chega como **código** (ex.: `SM-A125M`), não "Android"; o Safari não informa o modelo (só "iPhone"). Ver pergunta 2 do §11. Alinhar `maxLength` 60 do contrato com os 30 da tela | #27 |
| G5 | ADR-0004 ainda cita RNF-07 de 2 s | RNF-07 | Atualizar o texto para 3 s com desbloqueio | #28/#32 |

---

## 11. Respostas do Allan (29/11/2026)

1. Manter "sincroniza" nos dois avisos de 3 dias (T-07.11 e T-07.12): "Este celular não sincroniza há 3 dias".
2. Nome automático: "Android" ou "iPhone", com opção de renomear (G4 resolvido: sem ler o modelo).
3. ~~Depois de copiar o código de recuperação, mostrar a linha de apoio de T-02.10.~~ *(superado, ADR-0012 e ADR-0014)*

---

## 12. Painel administrativo (W18 a W22): checklist WCAG AA e leis de IHC

Checklist de **pré-revisão** para o front e o QA (a revisão formal por tela fica para a etapa 4, na tela
implementada). Marque item a item.

**WCAG 2.2 AA (RNF-13)**

- [ ] 1.3.1: tabela com `th scope="col"` e `caption` oculta; cartões com `dl` (Papel, Último acesso, Estado); rótulo visível em todo campo de `FilterBar` e de W18b.
- [ ] 1.4.3 e 1.4.11: texto ≥ 4,5:1; ícone e borda dos estados ≥ 3:1; `UserStateTag`, `ErrorRow` e `HealthCard` com texto, nunca só cor.
- [ ] 1.4.10: 320 px sem rolagem horizontal (tabela vira `AdminCard`); zoom 200% sem perda.
- [ ] 2.1.1 e 2.1.2: teclado em tudo; folha **Mais ações**, **Filtrar** e detalhe de erro abrem e fecham com Esc; sem armadilha de foco fora do diálogo.
- [ ] 2.4.3 e 2.4.11: ordem de foco = ordem visual; cabeçalho e rodapé fixos com `scroll-padding`; diálogo de exclusão e de redefinição abre com foco em **Voltar**.
- [ ] 2.5.8: alvo ≥ 24 px (o projeto usa 44 px no computador e 48 px no celular).
- [ ] 3.3.1 e 3.3.3: erro junto ao campo (`aria-invalid`, `aria-describedby`), com a causa e o que fazer (T-19.5).
- [ ] 4.1.2: nomes que dizem o objeto ("Redefinir senha de Maria", "Copiar número do pedido"); botão indisponível com `aria-disabled` e motivo visível.
- [ ] 4.1.3: "Senha copiada.", "Atualizado às hh:mm" e "foi excluída" na região `aria-live` única. **A senha provisória nunca é anunciada.**
- [ ] Senha provisória: `code` com `translate="no"`; sem `input` e sem `autocomplete`; fora de URL, toast, histórico de rota e log do front; zerada ao fechar.
- [ ] `prefers-reduced-motion`: nenhuma animação de entrada em diálogo ou folha.
- [ ] `lang="pt-BR"` e títulos de página ("Administração · Usuários", etc.).

**Leis de usabilidade (skill `usability-hci-laws`)**

| Lei | Aplicação nestas telas | Pré-revisão |
| --- | --- | --- |
| N1 Visibilidade do estado | toda ação tem retorno (toast, erro junto ao campo, "Atualizado às") | passa (previsto) |
| N5 / S5 Prevenção de erros | redefinir e excluir pedem confirmação com a consequência escrita; ações proibidas aparecem desabilitadas com motivo | passa (previsto) |
| S6 Desfazer | não se aplica à exclusão: a API não tem desfazer; a confirmação é a proteção | **atenção** (registrado) |
| N6 Reconhecer em vez de lembrar | o código do erro tem exemplo no campo de busca ("Ex.: AUTH-306") | passa (previsto) |
| Hick | no máximo 2 botões visíveis por linha; menu com 4 itens; um botão dourado por tela | passa (previsto) |
| Fitts | ação destrutiva longe da principal (em "Mais ações", com régua); 48 px no celular | passa (previsto) |
| Miller | senha em 4 grupos de 4; datas e horas em blocos; filtros em folha no celular | passa (previsto) |
| Tesler | o servidor calcula o `state`; o sistema preenche o papel padrão (Personal) e mostra "Último acesso" sem pesquisa | passa (previsto) |
| Doherty | lista e saúde em esqueleto; "Atualizar" manual (sem consulta automática no 4G) | passa (previsto) |
| Von Restorff | um único botão dourado por tela (Novo usuário, Criar, Aplicar filtros, Atualizar) | passa (previsto) |
| Gestalt | régua e grupo separam ações destrutivas; cartões agrupam cada pessoa ou erro | passa (previsto) |
| Jakob | tabela, filtro em linha e "Mostrar mais" são padrões conhecidos | passa (previsto) |
| Pico-fim | o momento crítico (copiar a senha) tem caixa de confirmação; o fim tem toast de conclusão | passa (previsto) |

**Mudanças de risco que o front deve tratar como grave** (falha grave impede a revisão): senha em URL,
toast ou log; tabela com rolagem horizontal no celular; ação de excluir ou redefinir sem confirmação;
"Excluir" ao lado de "Salvar"; papel `superuser` mostrado a quem não é superuser.

## 13. Perguntas do painel administrativo (respondidas pelo Allan em 22/12/2026)

1. **Celular:** **Sim.** `/admin` funciona no celular, mobile first, com alvos de toque de 48 px. (Implementado: o `App.jsx` já abre `/admin/*` no ramo do celular para o superuser.)
2. **Menu por papel:** **Sim, com ajuste.** O menu é filtrado pelo papel: a Rosa não vê "Administração"; o superuser, dentro do painel, não vê os itens da Rosa nem da nutricionista; a nutricionista não vê os dos outros. Link "Administração" no cabeçalho do atendimento (celular), visível só para o superuser. Para testar algo que só a Rosa acessa, o Allan cria um usuário com esse papel, faz o teste e exclui o usuário.
3. **Segundo fator:** **Sem 2FA por ora** (testes ficariam burocráticos). Fica registrado em `docs/arquitetura/implementacoes-futuras.md`. A duração da sessão do painel ainda não foi decidida.
4. **Endereço de origem (`ip`):** **Só no detalhe** do registro, não na lista.
5. **Detalhe de erro:** **Dentro da lista**, sem rota nova.
6. **Nomes dos papéis:** **Confirmado** (Personal, Nutricionista, Administrador).
7. **Ações da trilha:** o Allan pediu uma explicação curta (ainda sem confirmação). Explicação: a trilha mostra as ações que o servidor já grava (entrar, falhar, criar, alterar, trocar senha, desbloquear, desativar, excluir). Nutricionista e exames entram quando o portal existir.
8. **Backup e sincronização:** **Concordo** com o texto "Ainda não ligado".
9. **Pouco espaço no disco:** **Concordo:** alerta com menos de 1 GB ou 10% livre. *(Código atual usa só 1 GB; ver DECISÃO PENDENTE em `docs/handoff/pendencias-de-decisao.md`.)*
10. **Spec desatualizada:** **Atualizar.** Feito em 22/12/2026: `docs/spec/painel-administrativo.md` revisada para a nuvem (ADR-0001), com `/admin` como endereço.
11. **Exclusão:** dupla checagem, como ao apagar um repositório no GitHub: ao excluir aluno, "tem certeza?" e digitar o nome do aluno. Para usuário, a decisão de 22/12/2026 (item g) é digitar o usuário (T-19.17). Para treino, **[DECISÃO PENDENTE DO ALLAN: digitar o nome também para excluir treino?]**
