// Armazenamento do navegador bloqueado (card #129): o app não pode quebrar na abertura.
import { describe, it, expect } from 'vitest';
import { armazenamentoLocal, criarArmazenamentoEmMemoria } from '../src/lib/armazenamento-local.js';

function falsoLocalStorage() {
  const dados = new Map();
  return {
    getItem: (k) => (dados.has(k) ? dados.get(k) : null),
    setItem: (k, v) => { dados.set(k, String(v)); },
    removeItem: (k) => { dados.delete(k); },
  };
}

describe('armazenamentoLocal', () => {
  it('usa o localStorage do navegador quando ele funciona', () => {
    const ls = falsoLocalStorage();
    expect(armazenamentoLocal({ localStorage: ls })).toBe(ls);
  });

  it('não lança erro quando o acesso ao localStorage é bloqueado (SecurityError)', () => {
    const escopo = {};
    Object.defineProperty(escopo, 'localStorage', {
      get() { throw new Error('SecurityError: Access is denied'); },
    });
    const armazenamento = armazenamentoLocal(escopo);
    expect(armazenamento.getItem('x')).toBeNull();
    armazenamento.setItem('x', 1);
    expect(armazenamento.getItem('x')).toBe('1');
  });

  it('cai para a memória quando gravar falha (modo privado com cota zerada)', () => {
    const ls = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); }, removeItem: () => {} };
    const armazenamento = armazenamentoLocal({ localStorage: ls });
    expect(armazenamento).not.toBe(ls);
    armazenamento.setItem('chave', 'valor');
    expect(armazenamento.getItem('chave')).toBe('valor');
  });

  it('cai para a memória quando não existe localStorage', () => {
    const armazenamento = armazenamentoLocal({});
    armazenamento.setItem('a', 'b');
    armazenamento.removeItem('a');
    expect(armazenamento.getItem('a')).toBeNull();
  });
});

describe('criarArmazenamentoEmMemoria', () => {
  it('guarda como texto e remove a chave', () => {
    const m = criarArmazenamentoEmMemoria();
    m.setItem('n', 2);
    expect(m.getItem('n')).toBe('2');
    m.removeItem('n');
    expect(m.getItem('n')).toBeNull();
  });
});
