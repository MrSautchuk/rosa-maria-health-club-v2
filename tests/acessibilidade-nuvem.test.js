// Guarda de acessibilidade para a nuvem (card #129). Lê os arquivos como texto, no estilo de contrast-tokens.test.js.
// Não prova a cascata do navegador: isso é confirmado no aparelho (ver docs/design/revisao-acessibilidade.md).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const estilos = fs.readdirSync(path.join(root, 'src/styles')).filter((f) => f.endsWith('.css'));
const css = estilos.map((f) => ler(`src/styles/${f}`)).join('\n');
const acessibilidade = ler('src/styles/acessibilidade.css');

describe('tamanho do texto (fonte grande do sistema)', () => {
  it('nenhum font-size em px fixo (usa rem, que acompanha a fonte do sistema)', () => {
    const fixos = css.match(/font-size:\s*[0-9.]+px/g) ?? [];
    expect(fixos).toEqual([]);
  });
});

describe('zoom e viewport', () => {
  const html = ler('index.html');
  it('não bloqueia o zoom do usuário', () => {
    expect(html).not.toMatch(/maximum-scale/);
    expect(html).not.toMatch(/user-scalable\s*=\s*(no|0)/);
  });
  it('idioma da página é português', () => {
    expect(html).toMatch(/<html lang="pt-BR">/);
  });
  it('teclado virtual redimensiona o conteúdo (Chrome Android)', () => {
    expect(html).toMatch(/interactive-widget=resizes-content/);
  });
  it('o toque com dois dedos continua fazendo zoom na área de rolagem do celular', () => {
    expect(ler('src/styles/mobile.css')).toMatch(/\.m-body \{[^}]*touch-action: pan-y pinch-zoom/);
  });
  it('o app não trava a orientação (WCAG 1.3.4)', () => {
    expect(ler('vite.config.js')).toMatch(/orientation:\s*'any'/);
  });
});

describe('alvos de toque e campos no celular', () => {
  it('há regra só para ponteiro grosso com alvo de 44 px', () => {
    expect(acessibilidade).toMatch(/@media \(pointer: coarse\)[\s\S]*min-height: 44px/);
  });
  it('campos no celular têm fonte de 16 px ou mais (iPhone não dá zoom ao focar)', () => {
    const bloco = acessibilidade.match(/@media \(pointer: coarse\)\s*\{[\s\S]*?\n\}/)[0];
    expect(bloco).toMatch(/\.input[\s\S]*font-size: 1rem/);
  });
});

describe('alto contraste e movimento', () => {
  it('o alto contraste do Windows mostra o estado selecionado com contorno', () => {
    expect(acessibilidade).toMatch(/@media \(forced-colors: active\)[\s\S]*aria-selected='true'[\s\S]*outline: 2px solid CanvasText/);
  });
  it('animações desligadas continuam previstas no CSS base', () => {
    expect(ler('src/styles/base.css')).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });
  it('o CSS de acessibilidade é o último a carregar, para vencer as regras anteriores', () => {
    const main = ler('src/main.jsx');
    const ordem = [...main.matchAll(/import '\.\/styles\/([\w-]+)\.css';/g)].map((m) => m[1]);
    expect(ordem[ordem.length - 1]).toBe('acessibilidade');
  });
});

describe('safe-area do iPhone', () => {
  it('há insets laterais além dos de topo e de base (paisagem com notch)', () => {
    expect(acessibilidade).toMatch(/env\(safe-area-inset-left/);
    expect(acessibilidade).toMatch(/env\(safe-area-inset-right/);
  });
});
