// Contraste de cores pelo WCAG 2.x (sem biblioteca): razão entre duas cores hex, teste AA e escolha
// automática entre texto claro e escuro sobre um fundo. Usado pelo teste de tokens do design.
// Cores sempre no formato "#rrggbb".

export const AA_TEXT = 4.5; // texto normal (WCAG 1.4.3)
export const AA_LARGE_OR_UI = 3; // texto grande, ícones e anel de foco (WCAG 1.4.11)

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/** Confere o formato "#rrggbb" e lança erro se não for uma cor válida. */
export function assertHexColor(value) {
  if (typeof value !== 'string' || !HEX_COLOR.test(value)) {
    throw new TypeError(`Cor inválida: ${String(value)} (use "#rrggbb")`);
  }
  return value.toLowerCase();
}

/** "#rrggbb" para [r, g, b], cada canal de 0 a 255. */
export function hexToRgb(hex) {
  const n = parseInt(assertHexColor(hex).slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// WCAG: canal sRGB (0 a 255) convertido para luz linear.
function linearChannel(value) {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** Luminância relativa (0 = preto, 1 = branco), pela fórmula do WCAG. */
export function relativeLuminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(linearChannel);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste entre duas cores, de 1 a 21. A ordem das cores não importa. */
export function contrastRatio(colorA, colorB) {
  const [high, low] = [relativeLuminance(colorA), relativeLuminance(colorB)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

/** Passa no AA? Texto normal exige 4,5:1; texto grande ou componente gráfico exige 3:1. */
export function meetsAA(ratio, { large = false } = {}) {
  return ratio >= (large ? AA_LARGE_OR_UI : AA_TEXT);
}

/**
 * Entre o texto claro e o escuro, devolve o que tem maior contraste sobre o fundo `background`.
 * Usado quando a cor do texto precisa acompanhar um fundo que pode mudar.
 */
export function readableTextOn(background, light = '#ffffff', dark = '#000000') {
  return contrastRatio(light, background) >= contrastRatio(dark, background) ? light : dark;
}
