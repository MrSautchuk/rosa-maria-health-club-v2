// Teste de contraste dos tokens de cor (WCAG AA). Lê src/styles/tokens.css e confere os pares principais
// de texto, botão, foco e erro. Também testa as funções de cor e a lista fechada de fontes.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { contrastRatio, meetsAA, readableTextOn, relativeLuminance, AA_TEXT } from '../shared/domain/color-contrast.js';
import { ALLOWED_FONT_FAMILIES, isAllowedFont, BRAND_FONTS } from '../shared/domain/brand-fonts.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tokensCss = fs.readFileSync(path.join(root, 'src/styles/tokens.css'), 'utf8');
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));

// Valor bruto de uma variável declarada em :root (ex.: "#f4f1ea" ou o gradiente inteiro).
function tokenRaw(name) {
  const match = tokensCss.match(new RegExp(`--${name}:\\s*([^;]+);`));
  if (!match) throw new Error(`Token --${name} não encontrado em tokens.css`);
  return match[1].trim();
}

// Primeira cor hex de um token (um token de cor simples ou o primeiro stop de um gradiente).
function tokenHex(name) {
  const hex = tokenRaw(name).match(/#[0-9a-fA-F]{6}\b/);
  if (!hex) throw new Error(`Token --${name} não tem cor hex`);
  return hex[0].toLowerCase();
}

// Todas as cores hex de um token, na ordem em que aparecem (usado no gradiente do cartão).
function tokenHexes(name) {
  return [...tokenRaw(name).matchAll(/#[0-9a-fA-F]{6}\b/g)].map((m) => m[0].toLowerCase());
}

// Cor do anel de foco: a última cor do sombreado (o anel externo, dourado).
function focusRingHex(name) {
  return tokenHexes(name).at(-1);
}

describe('funções de contraste (casos conhecidos)', () => {
  it('preto sobre branco dá 21:1 e a ordem não importa', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
  });

  it('a mesma cor dá 1:1', () => {
    expect(contrastRatio('#777777', '#777777')).toBeCloseTo(1, 5);
  });

  it('luminância do branco é 1 e do preto é 0', () => {
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 5);
    expect(relativeLuminance('#000000')).toBe(0);
  });

  it('meetsAA respeita 4,5:1 para texto normal e 3:1 para texto grande', () => {
    expect(AA_TEXT).toBe(4.5);
    expect(meetsAA(4.5)).toBe(true);
    expect(meetsAA(4.49)).toBe(false);
    expect(meetsAA(3, { large: true })).toBe(true);
    expect(meetsAA(2.99, { large: true })).toBe(false);
  });

  it('readableTextOn escolhe o texto que tem mais contraste', () => {
    expect(readableTextOn('#101012')).toBe('#ffffff');
    expect(readableTextOn('#d4af62')).toBe('#000000');
    expect(readableTextOn('#ffffff')).toBe('#000000');
  });

  it('cor inválida lança erro', () => {
    expect(() => contrastRatio('preto', '#ffffff')).toThrow(TypeError);
    expect(() => contrastRatio('#fff', '#ffffff')).toThrow(TypeError);
  });
});

describe('pares principais do tema padrão (tokens.css)', () => {
  // Texto principal sobre as superfícies escuras.
  it.each(['paper', 'surface', 'bg'])('--text sobre --%s passa 4,5:1', (bg) => {
    expect(contrastRatio(tokenHex('text'), tokenHex(bg))).toBeGreaterThanOrEqual(AA_TEXT);
  });

  // Texto sobre o botão dourado (todos os estados do botão primário).
  it.each(['gold', 'gold-hover', 'gold-press'])('--on-gold sobre --%s passa 4,5:1', (button) => {
    expect(contrastRatio(tokenHex('on-gold'), tokenHex(button))).toBeGreaterThanOrEqual(AA_TEXT);
  });

  // Texto secundário sobre o cartão (o gradiente tem dois tons; os dois precisam passar).
  it('--text-muted sobre --surface passa 4,5:1', () => {
    expect(contrastRatio(tokenHex('text-muted'), tokenHex('surface'))).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it('--text-muted sobre os dois tons do --surface-card passa 4,5:1', () => {
    const [top, bottom] = tokenHexes('surface-card');
    expect(top).toBeDefined();
    expect(bottom).toBeDefined();
    expect(contrastRatio(tokenHex('text-muted'), top)).toBeGreaterThanOrEqual(AA_TEXT);
    expect(contrastRatio(tokenHex('text-muted'), bottom)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  // Anel de foco: componente gráfico, então basta 3:1 contra a superfície ao redor.
  it.each(['focus', 'focus-dark'])('anel de foco de --%s passa 3:1 sobre o fundo', (name) => {
    const ring = focusRingHex(name);
    const background = name === 'focus' ? 'paper' : 'bg';
    expect(contrastRatio(ring, tokenHex(background))).toBeGreaterThanOrEqual(3);
  });

  // Erro: o texto de erro sobre as superfícies, e o texto sobre o botão de erro sólido.
  it.each(['paper', 'surface'])('--danger (texto de erro) sobre --%s passa 4,5:1', (bg) => {
    expect(contrastRatio(tokenHex('danger'), tokenHex(bg))).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it('--on-danger sobre --danger-solid passa 4,5:1', () => {
    expect(contrastRatio(tokenHex('on-danger'), tokenHex('danger-solid'))).toBeGreaterThanOrEqual(AA_TEXT);
  });
});

describe('lista fechada de fontes (brand-fonts.js)', () => {
  it('tem exatamente as famílias instaladas via @fontsource', () => {
    expect(ALLOWED_FONT_FAMILIES).toEqual(['Montserrat Variable', 'Manrope Variable', 'Cormorant Garamond']);
  });

  it('cada família da lista tem o pacote em package.json', () => {
    for (const font of Object.values(BRAND_FONTS)) {
      expect(packageJson.dependencies[font.package]).toBeDefined();
    }
  });

  it('a primeira família de cada --font-* de tokens.css está na lista', () => {
    for (const name of ['font-display', 'font-body', 'font-monogram']) {
      const firstFamily = tokenRaw(name).split(',')[0].trim().replace(/^['"]|['"]$/g, '');
      expect(isAllowedFont(firstFamily)).toBe(true);
    }
  });

  it('rejeita família fora da lista', () => {
    expect(isAllowedFont('Lexend')).toBe(false);
    expect(isAllowedFont('Inter')).toBe(false);
    expect(isAllowedFont(undefined)).toBe(false);
  });
});
