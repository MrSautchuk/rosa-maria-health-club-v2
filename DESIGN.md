---
name: Rosa Maria Health Club — Gestão de treinos
direction: "Estúdio Obsidian & Ouro" — moldura obsidian profunda (#09090B), painel interno
  flutuante em camadas escuras (#101012 / #141417), sidebar retrátil com atalhos rápidos,
  cartões de KPI com destaque dourado (#D4AF62), gráficos de área suaves e pílulas de status.
colors:
  bg: "#09090B"             # moldura externa e barra lateral
  ink: "#0D0D0F"            # cabeçalhos escuros, modais e barra mobile
  graphite: "#18181B"       # hover de navegação e botões secundários
  graphite-2: "#27272A"     # controles ativos
  paper: "#101012"          # painel principal flutuante
  surface: "#141417"        # cartões, tabelas e formulários
  surface-elevated: "#1C1B18" # item ativo da navegação e destaque
  surface-sunken: "#0C0C0E" # campos, linhas aninhadas e trilhas de abas
  line: "#232220"           # bordas sutis de 1 px
  line-strong: "#32302B"    # contornos de campos e cartões ativos
  text: "#F4F1EA"           # marfim claro — 16,5:1+ sobre surface/paper
  text-muted: "#A19B90"     # 6,7:1 sobre surface · 7,3:1 sobre paper
  text-subtle: "#857F75"    # 4,7:1 sobre bg — rótulos de grupo e legendas
  on-dark-strong: "#FFFFFF" # títulos e números principais
  gold: "#D4AF62"           # ação principal, realces de gráfico e anéis
  gold-hover: "#E1BE74"
  gold-press: "#BE984A"
  gold-ink: "#E0BE76"       # dourado para texto e links sobre escuro (10,8:1)
  gold-soft: "rgba(212,175,98,.14)"
  gold-faint: "rgba(212,175,98,.07)"
  gold-dim: "rgba(212,175,98,.28)"
  on-gold: "#11100C"        # 9,2:1 sobre --gold
  success: "#4ADE80" / solid "#176A44" / soft "rgba(74,222,128,.13)"
  danger:  "#F87171" / solid "#A6231D" / soft "rgba(248,113,113,.13)"
  info:    "#60A5FA" / soft "rgba(96,165,250,.13)"
  warning: "#FBBF24" / soft "rgba(251,191,36,.13)"
typography:
  display: "Montserrat Variable — indicadores numéricos, KPIs e títulos"
  body: "Manrope Variable — navegação, formulários, tabelas e cartões"
  monogram: "Cormorant Garamond — apenas o monograma R"
  scale: "12 · 13 · 15 · 16 · 19 · 23 · 28 · 40 (herói do celular)"
  numeric: "tabular-nums sempre"
spacing: "ritmo de 8 px — 4 · 8 · 12 · 16 · 20 · 24 · 28 · 32 · 40 · 48 · 56 · 72"
rounded: { xs: 6, sm: 8, md: 12, lg: 14, pill: 999 }
shadow:
  card: "0 1px 2px rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.03)"
  raised: "0 24px 56px rgba(0,0,0,.65), 0 0 0 1px rgba(255,255,255,.06)"
motion: "120–180 ms cubic-bezier(0.2,0,0,1) · prefers-reduced-motion desliga tudo"
components:
  shell: "moldura #09090B + sidebar retrátil 252/72 px + painel interno arredondado (14 px)"
  topbar: "barra fina fixa (60 px) com botão de recolher sidebar, título, pílula de data e CTAs"
  kpi-card: "4 cartões no topo; 1º com gradiente dourado sutil + barra de progresso; ícones semânticos"
  area-chart: "gráfico SVG de área dupla suave (Dourado Presenças + Esmeralda Atendimentos)"
  nested-row: "linhas em cartão recuado (#0C0C0E, raio 10 px) com avatar circular de iniciais douradas"
  status-tag: "pílula (999 px) translúcida com borda, ícone e texto obrigatórios"
  mobile-hero: "cartão de horário em destaque no cabeçalho obsidian do PWA (/atendimento)"
---

# Rosa Maria Health Club — Design (v3 · Estúdio Obsidian & Ouro)

## Direção
"Estúdio Obsidian & Ouro". A interface evolui a identidade preto e dourado para um workspace escuro em
camadas: moldura externa obsidian (`#09090B`), painel principal flutuante (`#101012`) com bordas suaves
(`14 px`), cartões em degradê discreto (`#191815 → #131316`) e dourado quente (`#D4AF62`) reservado
para ações principais, destaques de KPI e progresso.

## Assinaturas visuais
1. **Painel flutuante (Inset Frame)** na versão web, com sidebar retrátil, barra de ação rápida e perfil da Rosa no rodapé.
2. **Barra de topo fina e limpa** com alternador de sidebar, título em caixa normal e pílula de data.
3. **Cartões de KPI (4 colunas)** com anéis de destaque dourado, porcentagem de conclusão e ícones semânticos.
4. **Gráfico de área suave** de frequência recente (30 / 7 dias), sem dependências externas.
5. **Linhas aninhadas e avatares circulares** com iniciais em dourado suave (`RM`, `HS`, `TR`).
6. **PWA Obsidian (`/atendimento`)** com seletor de dia em pílula, cartão do horário atual em destaque e botões táteis de presença/falta (`>= 44 px`).

## Regras fixas
- Zero roxo/violeta/índigo em qualquer superfície, ícone ou gráfico.
- Estados sempre comunicam com cor + ícone + texto (WCAG 2.2 AA).
- Números tabulares (`tabular-nums`) em qualquer quantidade, data ou horário.
- Tudo via `tokens.css`; `color-scheme: dark` ativo para controles nativos.

## Contraste verificado (WCAG 2.2 AA)
| Par (texto → fundo) | Razão |
| --- | --- |
| Texto `#F4F1EA` → `#141417` / `#101012` | 16,5:1 · 17,1:1 |
| Secundário `#A19B90` → `#141417` / `#101012` | 6,7:1 · 7,3:1 |
| Sutil `#857F75` → `#09090B` / `#101012` | 4,7:1 · 4,6:1 |
| Dourado-texto `#E0BE76` → `#141417` / `#09090B` | 10,8:1 · 11,6:1 |
| Botão primário `#11100C` → `#D4AF62` | 9,2:1 |
| Branco `#FFFFFF` → `#176A44` (presente ativo) | 6,1:1 |
| Branco `#FFFFFF` → `#A6231D` (falta ativa) | 7,3:1 |
