// Confirmação por digitação (exclusão): comparação pura, sem DOM.
import { describe, it, expect } from 'vitest';
import { namesMatch, foldName } from '../shared/domain/confirm-name.js';

describe('namesMatch', () => {
  it('aceita o nome exato', () => {
    expect(namesMatch('Maria Silva', 'Maria Silva')).toBe(true);
  });

  it('ignora maiúsculas e minúsculas', () => {
    expect(namesMatch('maria silva', 'Maria Silva')).toBe(true);
    expect(namesMatch('MARIA SILVA', 'Maria Silva')).toBe(true);
  });

  it('ignora acentos', () => {
    expect(namesMatch('Joao Pereira', 'João Pereira')).toBe(true);
    expect(namesMatch('josé', 'JOSE')).toBe(true);
  });

  it('ignora espaços nas pontas', () => {
    expect(namesMatch('  Maria Silva  ', 'Maria Silva')).toBe(true);
  });

  it('não ignora espaço no meio nem letra diferente', () => {
    expect(namesMatch('MariaSilva', 'Maria Silva')).toBe(false);
    expect(namesMatch('Maria Silv', 'Maria Silva')).toBe(false);
    expect(namesMatch('Maria Silva Souza', 'Maria Silva')).toBe(false);
  });

  it('nunca confirma quando o nome esperado está vazio', () => {
    expect(namesMatch('', '')).toBe(false);
    expect(namesMatch('   ', '  ')).toBe(false);
    expect(namesMatch('', undefined)).toBe(false);
  });

  it('trata valores nulos como vazio', () => {
    expect(namesMatch(null, 'Ana')).toBe(false);
    expect(namesMatch(undefined, 'Ana')).toBe(false);
  });
});

describe('foldName', () => {
  it('tira acentos e deixa em minúsculas sem as pontas', () => {
    expect(foldName('  Ação  ')).toBe('acao');
  });
});
