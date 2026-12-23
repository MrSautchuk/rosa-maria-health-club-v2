// Funções puras de acessibilidade da segunda rodada do card #129: campo com ajuda e erro, modo celular e foco na troca.
import { describe, it, expect } from 'vitest';
import { propsDoCampo } from '../src/lib/campo-acessivel.js';
import { ehModoCelular, CONSULTA_MODO_CELULAR } from '../src/lib/modo-de-tela.js';
import { deveMoverFocoNaTroca } from '../src/lib/foco-na-troca.js';

describe('propsDoCampo', () => {
  it('sem dica nem erro, não liga nada', () => {
    expect(propsDoCampo({ id: 'c1' })).toEqual({ 'aria-describedby': undefined, 'aria-invalid': undefined });
  });
  it('dica aparece na descrição quando não há erro', () => {
    expect(propsDoCampo({ id: 'c1', hint: 'Ex.: 70' })['aria-describedby']).toBe('c1-hint');
  });
  it('com erro, a dica some da descrição e o erro entra, com aria-invalid', () => {
    const p = propsDoCampo({ id: 'c1', hint: 'Ex.: 70', error: 'Preencha o campo' });
    expect(p['aria-describedby']).toBe('c1-err');
    expect(p['aria-invalid']).toBe('true');
  });
  it('soma à descrição que o campo já tinha, sem substituir', () => {
    const p = propsDoCampo({ id: 'c1', error: 'Erro', props: { 'aria-describedby': 'outra' } });
    expect(p['aria-describedby']).toBe('outra c1-err');
  });
  it('mantém o restante dos atributos do campo', () => {
    expect(propsDoCampo({ id: 'c1', props: { required: true } }).required).toBe(true);
  });
});

describe('ehModoCelular', () => {
  it('celular em pé continua celular', () => {
    expect(ehModoCelular({ largura: 390, altura: 844, toqueGrosso: true })).toBe(true);
  });
  it('celular deitado continua celular (não troca de tela ao girar)', () => {
    expect(ehModoCelular({ largura: 844, altura: 390, toqueGrosso: true })).toBe(true);
    expect(ehModoCelular({ largura: 932, altura: 430, toqueGrosso: true })).toBe(true);
  });
  it('computador com janela larga é computador', () => {
    expect(ehModoCelular({ largura: 1366, altura: 768, toqueGrosso: false })).toBe(false);
  });
  it('tablet deitado com toque é computador', () => {
    expect(ehModoCelular({ largura: 1024, altura: 768, toqueGrosso: true })).toBe(false);
  });
  it('a consulta do app cobre largura e altura com toque', () => {
    expect(CONSULTA_MODO_CELULAR).toMatch(/max-width: 760px/);
    expect(CONSULTA_MODO_CELULAR).toMatch(/pointer: coarse\) and \(max-height: 500px/);
  });
});

describe('deveMoverFocoNaTroca', () => {
  it('muda o foco quando o endereço muda', () => {
    expect(deveMoverFocoNaTroca('/alunos', '/agenda')).toBe(true);
  });
  it('não muda quando é o mesmo endereço', () => {
    expect(deveMoverFocoNaTroca('/agenda', '/agenda')).toBe(false);
  });
});

// Alvos de 44 px no celular, incluindo as bolinhas do dia e o ícone de ação (revisao-acessibilidade.md, pendência 6).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const acessibilidadeCss = fs.readFileSync(path.join(raiz, 'src/styles/acessibilidade.css'), 'utf8');

describe('alvos do celular em 44 px (folha de acessibilidade)', () => {
  it('ícone de ação e bolinha do dia chegam a 44 px com ponteiro grosso', () => {
    const bloco = acessibilidadeCss.match(/@media \(pointer: coarse\)\s*\{[\s\S]*?\n\}/)[0];
    expect(bloco).toMatch(/\.m-icon-btn \{ width: 44px; height: 44px; \}/);
    expect(bloco).toMatch(/\.m-dot \{ min-width: 44px; min-height: 44px; \}/);
  });
});
