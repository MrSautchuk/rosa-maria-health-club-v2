> **Revisão de 23/12/2026 (docs, #133):** rodada 3 de revisão de acessibilidade. Linhas sobre código de acesso, código de recuperação e endereço por IP são histórico (superadas pelo ADR-0012 e ADR-0013); os demais critérios seguem como registro da época.

# Revisão de acessibilidade — WCAG 2.2 AA (rodada 2, 29/11/2026)

Escopo: telas novas e alteradas desta rodada (W01–W17 em `wireframes/telas-rodada-2.md`), no
celular (360 px, Android/Chrome e iPhone/Safari) e no computador (1366 px, Chrome/Edge). Requisitos:
RNF-13 (WCAG 2.2 AA), RNF-03 (animações desligadas, zoom 200%, alto contraste), RNF-14 (português,
código de erro visível). Base: `prototipo/index.html` + skill `accessibility-compliance-accessibility-audit`.

**Como foi verificado:** contraste calculado pela fórmula do WCAG (script local) para todo par de cor
novo; capturas do protótipo a 360 px (dentro de moldura de 360 px reais) e 1366 px, sem rolagem
horizontal; leitura do HTML para nomes, papéis e estados; checagem manual da ordem de foco no código.
**Não feito ainda:** teste com leitor de tela real (TalkBack/VoiceOver/NVDA) e axe — fica para o QA
na tela implementada (etapa 4).

## Resultado por critério

| Critério | Resultado | Evidência / requisito para o front |
| --- | --- | --- |
| 1.1.1 Conteúdo não textual | passa | Ícones com `aria-hidden` sempre ao lado de texto; sino com nome "Avisos, 3 não lidos"; "aguardando envio" tem texto visível |
| 1.3.1 Informações e relações | passa | Exercícios em `fieldset` + `legend` com o nome do treino; campos com `label`; conflito com `dl` (Onde/Quando); seções com títulos; abas com `role="tablist"` |
| 1.3.5 Propósito do campo | passa | Código: `autocomplete="current-password"` + campo `username` oculto; e-mail do backup `autocomplete="off"` (não é o e-mail da Rosa) |
| 1.4.1 Uso de cor | passa | Vaga/Lotado = ícone ✓/✕ + palavra + número; conectado/sem computador = ícones diferentes + texto; feito = caixa marcada + risco + "feito" para o leitor; não lido = "Novo" + negrito |
| 1.4.3 Contraste (texto) | passa | Tabela abaixo: menor par novo 5,26:1 |
| 1.4.4 Redimensionar texto / 1.4.10 Reflow | passa | Unidades rem; conflito, sugestões e agenda empilham abaixo de 720 px (= 1366 px com zoom 200%); a 360 px nenhuma rolagem horizontal |
| 1.4.11 Contraste não textual | passa (corrigido) | Borda da caixa era `line-strong` 1,71:1 → **`text-muted` 2 px, 7,04:1**; borda dos campos `text-muted` 7,04:1; horário com vaga/lotado com borda `success`/`danger` (5,35 / 5,64:1 sobre o fundo suave); anel de foco 6,2:1 |
| 1.4.12 Espaçamento de texto | passa | Só `min-height`, nenhuma altura fixa em texto; selos com `white-space: nowrap` curtos |
| 1.4.13 Conteúdo em foco/hover | passa | Nenhuma explicação depende de tooltip: motivo de botão desabilitado aparece visível abaixo dele |
| 2.1.1 Teclado | passa | Só controles nativos (`button`, `input type=checkbox`, `dialog`); Espaço marca exercício; Enter abre |
| 2.1.2 Sem armadilha | passa | Diálogos nativos fecham com Esc (exceto W16, que fecha com "Continuar usando" ou ao travar) |
| 2.2.1 Tempo ajustável | passa (corrigido) | Bloqueio por inatividade (RN-11) ganhou aviso **antes**: W16 com 60 s no computador e 30 s no celular e "Continuar usando" (≥ 20 s pedidos pelo critério). O rascunho é guardado e volta após desbloquear. Espera de RN-04 é segurança, não prazo para concluir tarefa |
| 2.2.2 Pausar, parar, ocultar | passa | Contagem da espera é essencial (diz quando tentar). Recomendação: mostrar também a hora fixa ("às 08:42") |
| 2.3.1 Três flashes | passa | Sem piscadas; spinner gira sem flash |
| 2.4.3 Ordem do foco | passa | Ordem do DOM = ordem visual; ao concluir conflito/remarcação o foco vai para o botão da tela final; diálogo devolve o foco a quem abriu |
| 2.4.6 Títulos e rótulos | passa | Títulos de letreiro descrevem a tela ("Marcação para conferir", "Ana Souza faltou, remarcar?") |
| 2.4.7 Foco visível | passa | `--focus` (anel dourado-tinta 6,2:1) no claro; `--focus-dark` (9,3:1) no preto; foco da caixa aparece na caixa visual |
| **2.4.11 Foco não encoberto (2.2)** | passa com requisito | Cabeçalho preto fixo do celular (`.m-head`) e topo fixo do computador (`.page-head`) podem cobrir o campo focado. **Front:** `scroll-padding-top` = altura do cabeçalho. *Estado em 20/12/2026: `html { scroll-padding-top: 72px }` no código, valor estimado (medir a altura real no celular). O rodapé fixo "Salvar avaliação" não existe no código: se for criado, precisa de `scroll-padding-bottom`* |
| 2.5.3 Rótulo no nome | passa (corrigido) | Nome acessível do horário começa pelo texto visível: "07:30 Lotado, 4 de 4 ocupados, Seg 30/11" |
| **2.5.7 Movimento de arrastar (2.2)** | passa | Restaurar: "Arraste o arquivo" tem o botão "Escolher arquivo"; o deslizar entre horários já tinha setas |
| **2.5.8 Tamanho do alvo (2.2)** | passa | Todos os alvos ≥ 44 px (caixa de exercício: linha inteira ≥ 64 px; CA-19.6 pede 24 px); links "Trocar", "Esqueci o código" com 44 px de altura |
| 3.1.1 Idioma | passa | `lang="pt-BR"` |
| **3.2.6 Ajuda consistente (2.2)** | passa | Toda falha de ambiente termina igual: o que fazer + "avise o Allan" + "Cód. de erro XXX-000" no mesmo lugar |
| 3.3.1 / 3.3.3 Erro e sugestão | passa | Mensagens junto ao campo com `aria-describedby` e `aria-invalid`; dizem como corrigir (ex.: "Use só números, com vírgula se precisar. Ex.: 64,5") |
| 3.3.4 Prevenção de erro | passa | Restaurar (substitui dados) tem passo de confirmação; desconectar celular e dispensar falta pedem confirmação; lotado pede confirmação |
| **3.3.7 Entrada redundante (2.2)** | passa | Nada é pedido duas vezes no mesmo fluxo; o código novo no celular é pedido uma vez só |
| **3.3.8 Autenticação acessível (2.2)** | passa com requisito | *Atualizado em 20/12/2026 (ADR-0012): o login é usuário e senha, não mais código de acesso; a regra continua: senha é teste de memória, permitido porque **colar e gerenciador de senhas funcionam** e há "Mostrar". Rota de código (`/auth/setup`, `/auth/unlock`) saiu do contrato.* **Front:** um único campo (não 6 caixinhas), sem bloquear colar, `autocomplete="current-password"`, campo `username` oculto. No celular a digital é a alternativa. Código de recuperação: aceita colar, sem distinção de maiúsculas |
| 4.1.2 Nome, papel, valor | passa | Presente/Falta com `aria-pressed`; indicador de conexão com `aria-expanded`; botão indisponível com `aria-disabled` + `aria-describedby` (continua focável e lê o motivo); abas com `aria-selected` (**front:** setas ← → entre abas) |
| 4.1.3 Mensagens de status | passa (corrigido) | Região `aria-live="polite"` para avisos curtos, resultado do teste de backup e "Supino reto feito. 2 de 4 exercícios." A contagem da espera **era anunciada a cada segundo** → agora só no início ("Tente de novo em 30 segundos") e no fim ("Pode tentar de novo") |

## RNF-03 — preferências do sistema

| Item | Resultado | Evidência |
| --- | --- | --- |
| Animações desligadas | passa (corrigido em 20/12/2026) | `prefers-reduced-motion: reduce` desliga transições e o giro do spinner. **Falha achada no código:** o cartão do login (`.auth-card`, 4 s) estava excluído da regra global e girava com o ponteiro; agora `auth.css` zera a transição e o giro. A pílula da marca continua com 0,5 s (dentro do limite de 500 ms) |
| Zoom 200% e fonte grande | passa no protótipo; não verificado no código | Reflow acima; botões com `min-height` e quebra de linha. Tamanhos de texto em `rem` (`--fs-*`), então a fonte do sistema vale. Falta medir com zoom 200% no navegador (pendência) |
| Alto contraste do Windows | passa (corrigido em 20/12/2026) | Estava **só no protótipo**. No código o foco usava `box-shadow` (que o modo de alto contraste remove) e ficava invisível. Agora `base.css` tem `@media (forced-colors: active)`: contorno `Highlight` no foco (campos e caixa de exercício incluídos) e caixa marcada em `Highlight` |
| Tema escuro | passa (**correção**: não é "n.a.") | O app é **só escuro** (`tokens.css`: `color-scheme: dark`, sem tema claro). Ignorar o modo claro do Windows é o comportamento certo. Contraste medido nos tokens reais, ver tabela no fim |

## Contraste dos pares novos (calculado no protótipo claro, rodada 2: superado)

*Esta tabela usa as cores do protótipo (fundo claro, ex.: `#2E6B4E`). Não vale para o app, que é escuro. Os números do app estão na seção "Rodada 3" no fim.*

| Par (texto/elemento → fundo) | Razão | Uso |
| --- | --- | --- |
| `text-muted` #5F584B → `surface-sunken` #F2EDE3 | 6,03:1 | Exercício feito (riscado + esmaecido), "aguardando envio" — CA-19.2 pede ≥ 4,5:1 |
| `text-muted` → branco | 7,04:1 | Token de prescrição, borda da caixa, borda dos campos |
| `success` #2E6B4E → `success-soft` #E4EFE7 | 5,35:1 | "Vaga", "Treino realizado" |
| `danger` #B22317 → `danger-soft` #FAE8E5 | 5,64:1 | "Lotado", "Falta · remarcada" |
| branco → `danger` | 6,68:1 | Faixa "Alerta, estamos enfrentando problemas…" |
| `warning` #85590B → `warning-soft` #FBF1DB | 5,45:1 | "Não estou achando o computador", "Anote agora" |
| `info` #2C5A85 → `info-soft` #E3EDF5 | 6,09:1 | Ícone de falta a remarcar |
| `gold-ink` #7B5C1E → `gold-soft` #F4ECDA | 5,26:1 | Rótulos dourados sobre fundo dourado claro |
| `gold-on-dark` #D6B36C → `graphite` #26231E | 7,84:1 | "Sem o computador" no cabeçalho |
| `text-on-dark-muted` #B7AC99 → `graphite` | 6,99:1 | "Mostrar", prefixo `RM-` no escuro |
| `gold` #B8924A → `ink` (não textual) | 6,40:1 | Contador do sino |
| `gold-ink` foco → `surface-sunken` | 5,31:1 | Anel de foco sobre linhas feitas |

## Requisitos de acessibilidade para o front (resumo)

1. Caixa de exercício: `input type="checkbox"` nativo dentro do `label` da linha inteira; borda
   `text-muted` 2 px; feito = `line-through` (2 px no nome, 1 px no token) + `text-muted`, **sem opacidade**.
2. Anunciar "{nome} feito. X de Y exercícios." numa região `aria-live` única do app.
3. Aviso antes de travar (W16) com 60 s/30 s e rascunho preservado.
4. Campo de código único, colar liberado, gerenciador de senhas, "Mostrar".
5. Contagem da espera: visual a cada segundo, leitor de tela só início e fim.
6. `scroll-padding` para cabeçalho e rodapé fixos.
7. Botão indisponível = `aria-disabled` + motivo visível ligado por `aria-describedby` (não `disabled`, que tira do Tab).
8. Nenhuma informação só por cor; nenhum aviso só em tooltip.

## Resumo

| Resultado | Quantidade |
| --- | --- |
| Passa | 32 (29 critérios + 3 itens do RNF-03; 4 depois de corrigidos; 2 com requisito para o front) |
| Falha | 0 |
| Não se aplica | 1 (modo escuro) |

**Nenhuma tela reprovada.** O QA repete na tela implementada com axe, teclado e leitor de tela real.

---

## Ajustes da aprovação 3 (29/11/2026)

Telas alteradas: W02 (Copiar), W04/W05/W16 (travar na hora no celular), W06 (novo wireframe),
W07b/W07c (3 dias), W12b (Trocar senha protegido), W13 (Celular e renomear). Verificado no protótipo
com o script de auditoria (contraste, nome acessível, alvo ≥ 24 px): **sem falhas** nas partes novas.

| Critério | Resultado | Evidência / requisito para o front |
| --- | --- | --- |
| 1.4.1 Uso de cor | passa | "Copiado ✓": verde + ícone + palavra; "Não envia há 3 dias": ícone + texto + fundo de aviso |
| 1.4.3 Contraste | passa | `success` sobre `success-soft` 5,35:1 (Copiado); `warning` sobre `warning-soft` 5,45:1 (3 dias); nada de cor nova |
| 1.4.11 Contraste não textual | passa | Borda do botão Copiar copiado em `success` (5,35:1 sobre o fundo suave); campo inválido com borda `danger` |
| 2.1.1 Teclado | passa | Copiar, Trocar e Renomear são `button`; abas com ← → Home End (feito no protótipo) |
| 2.2.1 Tempo ajustável | passa | Aviso de 30 s/60 s mantido para a falta de uso. Travar ao bloquear a tela ou sair do app não é limite de tempo (é ação da própria Rosa) e o que estava marcado é guardado |
| 2.4.3 Ordem do foco | passa | Diálogos de senha e renomear focam o campo ao abrir; ao fechar com sucesso o foco vai para "Enviar backup de teste" / "Renomear" |
| 2.5.3 Rótulo no nome | passa | "Copiar código de acesso" / "Copiar código de recuperação" / "Renomear {nome}" começam pelo texto visível |
| 2.5.8 Tamanho do alvo | passa | Copiar e Renomear com 44 px de altura |
| 3.3.1 / 3.3.3 Erro e sugestão | passa | Código de recuperação, senha nova e nome com erro junto ao campo (`aria-invalid` + `aria-describedby`) |
| 3.3.7 Entrada redundante | passa | Código de recuperação pedido uma vez por troca de senha |
| 3.3.8 Autenticação acessível | passa com requisito | Campo do código de recuperação e da senha aceitam colar; senha com "Mostrar"; `autocomplete="new-password"` + campo `username` oculto com o e-mail do backup. Copiar o código (W02) ajuda a guardar no gerenciador de senhas |
| 4.1.2 Nome, papel, valor | passa | Abas com `aria-selected`/`aria-controls`/`tabpanel`; "Trocar" com `aria-haspopup="dialog"` |
| 4.1.3 Mensagens de status | passa | "Código copiado.", "Nome do celular salvo.", "Senha do e-mail trocada…" pela região `aria-live` única; o texto do botão muda, mas o nome acessível começa igual (sem anúncio duplicado) |

**Resumo dos ajustes:** 13 passa, 0 falha. Total da rodada 2: **45 passa, 0 falha, 1 n.a.**
Requisitos novos para o front estão em `pacote-front.md` §8.

---

## Rodada 3 — ambientes da nuvem (20/12/2026)

Motivo: o sistema saiu da rede local. Hoje roda na Oracle, em HTTPS pelo Caddy, com login por usuário e
senha (ADR-0012) e backup em outra hospedagem (ADR-0014). Esta rodada revisou o **código** do front
(`src/styles`, `src/components`) para os ambientes do RNF-03 e do RNF-13, sem rodar navegador nem
leitor de tela. Tudo abaixo é verificação **estática** (leitura do CSS e cálculo de contraste).

### O que foi corrigido no código

| Arquivo | Problema | Correção |
| --- | --- | --- |
| `src/styles/base.css` | Alto contraste do Windows: foco só com `box-shadow`, que some em `forced-colors` | `@media (forced-colors: active)`: contorno de 3 px em `Highlight` no foco (`:focus-visible`, campos e caixa de exercício); caixa marcada em `Highlight` |
| `src/styles/base.css` | Foco de âncora (links internos) pode ficar atrás do cabeçalho fixo | `html { scroll-padding-top: 72px }` (valor estimado; medir) |
| `src/styles/auth.css` | Cartão do login girava com 4 s de transição mesmo com animações desligadas (a regra global excluía `.auth-card`) | Bloco `prefers-reduced-motion`: transições em 0,01 ms, sem giro, sem brilho que passa |
| `src/styles/components.css` | Borda dos campos `line-strong` = 1,4:1 sobre o fundo (precisa de 3:1 para identificar o campo) | `text-muted` (6,7:1) |
| `src/styles/layout.css` | Mesma borda nos campos da tabela de editor de bloco | `text-muted` |
| `src/styles/mobile.css` | Caixa de exercício com borda `line-strong` = 1,4:1 e hover em `gold-dim` (1,6:1) | Borda `text-muted`; hover em `gold` |

Nenhum token foi alterado (`tokens.css` é travado por `tests/contrast-tokens.test.js`).

### Contraste dos tokens do app (tema escuro, calculado)

| Par (texto/elemento → fundo) | Razão | Situação |
| --- | --- | --- |
| `text` #f4f1ea → `bg` #09090b | 17,6:1 | passa |
| `text-muted` #a19b90 → `surface` #141417 | 6,7:1 | passa |
| `text-muted` → `surface-sunken` #0c0c0e (campos) | 7,1:1 | passa |
| `text-subtle` #857f75 → `bg` #09090b | 5,0:1 | passa (texto pequeno, limite 4,5:1) |
| `text-subtle` → `surface` #141417 | 4,6:1 | passa, no limite: não usar em texto menor que 12 px sobre `surface` sem folga |
| `gold-ink` #e0be76 → `surface` | 10,3:1 | passa |
| `on-gold` #11100c → `gold` #d4af62 | 9,2:1 | passa |
| `success` #4ade80 / `danger` #f87171 / `warning` #fbbf24 → `surface` | 10,6 / 6,7 / 11,0:1 | passa |
| `success` sobre `success-soft` | 8,2:1 | passa |
| `danger` sobre `danger-soft` | 5,6:1 | passa |
| `warning` sobre `warning-soft` | 8,5:1 | passa |
| Anel de foco `#e0be76` → `surface` | 10,3:1 | passa (3:1 pedido) |
| `line` #232220 → `surface` (borda decorativa) | 1,2:1 | não identifica controle: ok só como divisor |
| `line-strong` #32302b → `surface` | 1,4:1 | não basta para campo ou caixa (corrigido acima) |

### Pendências de acessibilidade (não corrigidas aqui)

1. **Zoom 200% e fonte do sistema grande**: não medido no navegador. Precisa de QA (1366 px com zoom 200% = 683 px úteis).
2. **Alto contraste, estados ativos**: itens de navegação, abas, chips e botão selecionado usam `background` ou `box-shadow`, que o modo de alto contraste apaga. Só o foco e a caixa de exercício foram tratados. Cada componente precisa de `outline` ou borda em `forced-colors`.
3. **Altura real do cabeçalho**: confirmar o `72px` do `scroll-padding-top` no celular (`.m-head`, com barra de dia) e no computador (`.page-head`).
4. **Rodapé fixo "Salvar avaliação"**: não existe no código. Se for criado, `scroll-padding-bottom` junto.
5. **Teste com leitor de tela e axe**: segue para o QA na tela implementada (TalkBack, VoiceOver, NVDA).
6. **Alvos de toque**: os controles de 36 px (`.m-dot`, bolinhas do dia) e 40 px (`.m-icon-btn`) passam do mínimo de 24 px do RNF-13, mas ficam abaixo dos 44 px pedidos para o celular na própria revisão. Os `.btn` de desktop ficam em 38 px. Decidir se sobe para 44 px.
7. **Textos de erro e de ambiente** (NET-, "Cód. de erro"): o texto de T-15.1 ainda fala em "Wi-Fi do estúdio" e "computador ligado". Ver `textos-da-interface.md`.

## Rodada 4 — segunda passada do card #129 (23/12/2026)

Verificação por código (leitura de componentes e testes). Nada disto foi visto em navegador nem em leitor de tela.

### O que foi corrigido

| Onde | Problema | Correção |
| --- | --- | --- |
| `src/components/ui.jsx` (`Field`) | Campo com erro ou dica sem `aria-describedby` nem `aria-invalid` quando o filho não era função | Filho único recebe id, descrição e `aria-invalid` (`src/lib/campo-acessivel.js`, teste em `tests/acessibilidade-funcoes.test.js`). A dica só entra na descrição quando está visível |
| `src/components/ui.jsx` (`ConfirmDialog`) | Em ação perigosa o foco inicial ia para o botão de confirmar (Enter apagava) | Em ação perigosa o foco inicial vai para "Cancelar" |
| Tabelas (10 arquivos de `src/features`) | `th` sem `scope` | `scope="col"` em todos os cabeçalhos |
| `src/App.jsx` | Ao trocar de tela, o foco ficava no item do menu | Foco vai para `#conteudo` (`src/lib/foco-na-troca.js`) |
| `src/App.jsx` | Celular deitado (largura acima de 760 px) trocava para o modo computador e podia perder o que estava digitado | Modo celular também com toque e altura até 500 px (`src/lib/modo-de-tela.js`). Girar o celular não troca de tela |
| `src/styles/acessibilidade.css` | Ícone de ação (40 px) e bolinhas do dia (36 px) abaixo de 44 px no celular | 44 px com ponteiro grosso |

### Já estava correto (conferido)

- `AdminDialog`: nome pelo título, foco inicial, Esc fecha, foco volta a quem abriu.
- `Dialog` (ui.jsx): usa `<dialog>` nativo (foco preso, Esc, retorno do foco).
- `TabBar`: `role="tablist"`, `aria-controls` ligado ao painel, setas e Home/Fim.
- Gráficos (`LineChart`, área): `role="img"` com texto com todas as datas e valores.

### Pendências que continuam

1. Formulários fora do `Field` (cerca de 100 campos `input`/`select` em `src/features`): ainda sem `aria-describedby` quando há erro. Cada tela precisa de `Field` ou de `propsDoCampo`.
2. Dois textos de erro ainda citam "Wi-Fi do estúdio" e "computador ligado" (T-15.1). Não alterei: texto de interface depende de aprovação do Allan.
3. Tema: o app é só escuro. Decisão do Allan (não há tema claro).
4. Zoom 200%, alto contraste real, teclado virtual e leitor de tela: só em aparelho ou QA.
