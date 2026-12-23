// Último uso compartilhado entre abas: grava, lê, e ignora valor inválido ou armazenamento bloqueado.
import { describe, it, expect } from 'vitest';
import { CHAVE_ULTIMO_USO, gravarUltimoUso, lerUltimoUso } from '../src/lib/ultimo-uso-computador.js';
import { criarArmazenamentoEmMemoria } from '../src/lib/armazenamento-local.js';

describe('ultimo uso no computador', () => {
  it('sem valor gravado, devolve 0', () => {
    expect(lerUltimoUso(criarArmazenamentoEmMemoria())).toBe(0);
  });

  it('grava o carimbo e lê de volta (outra aba enxerga)', () => {
    const storage = criarArmazenamentoEmMemoria();
    gravarUltimoUso(storage, 1_700_000_000_000);
    expect(storage.getItem(CHAVE_ULTIMO_USO)).toBe('1700000000000');
    expect(lerUltimoUso(storage)).toBe(1_700_000_000_000);
  });

  it('valor gravado que não é número válido vira 0', () => {
    const storage = criarArmazenamentoEmMemoria();
    storage.setItem(CHAVE_ULTIMO_USO, 'lixo');
    expect(lerUltimoUso(storage)).toBe(0);
    storage.setItem(CHAVE_ULTIMO_USO, '-5');
    expect(lerUltimoUso(storage)).toBe(0);
  });

  it('armazenamento bloqueado não lança erro', () => {
    const quebrado = {
      getItem: () => { throw new Error('bloqueado'); },
      setItem: () => { throw new Error('cheio'); },
    };
    expect(() => gravarUltimoUso(quebrado, 1)).not.toThrow();
    expect(lerUltimoUso(quebrado)).toBe(0);
    expect(() => gravarUltimoUso(undefined, 1)).not.toThrow();
    expect(lerUltimoUso(undefined)).toBe(0);
  });
});
