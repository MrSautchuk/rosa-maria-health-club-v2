// Seletor de itens por página (lista de erros): valida a opção, lê e grava no armazenamento, e ignora valor ruim.
import { describe, it, expect } from 'vitest';
import {
  CHAVE_ITENS_POR_PAGINA, ITENS_POR_PAGINA_PADRAO, OPCOES_ITENS_POR_PAGINA,
  gravarItensPorPagina, lerItensPorPagina, rotuloContador, validarItensPorPagina,
} from '../src/lib/itens-por-pagina.js';
import { criarArmazenamentoEmMemoria } from '../src/lib/armazenamento-local.js';

const armazenamentoQueFalha = {
  getItem: () => { throw new Error('bloqueado'); },
  setItem: () => { throw new Error('bloqueado'); },
};

describe('itens por pagina', () => {
  it('oferece 5, 10, 25 e 50, com padrão 25', () => {
    expect(OPCOES_ITENS_POR_PAGINA).toEqual([5, 10, 25, 50]);
    expect(ITENS_POR_PAGINA_PADRAO).toBe(25);
  });

  it('aceita as opções como número ou texto', () => {
    expect(validarItensPorPagina(10)).toBe(10);
    expect(validarItensPorPagina('50')).toBe(50);
  });

  it('valor fora da lista, vazio ou sem sentido cai no padrão', () => {
    expect(validarItensPorPagina(7)).toBe(25);
    expect(validarItensPorPagina('')).toBe(25);
    expect(validarItensPorPagina('abc')).toBe(25);
    expect(validarItensPorPagina(null)).toBe(25);
    expect(validarItensPorPagina(undefined)).toBe(25);
    expect(validarItensPorPagina(100)).toBe(25);
  });

  it('sem nada gravado, lê o padrão', () => {
    expect(lerItensPorPagina(criarArmazenamentoEmMemoria())).toBe(25);
  });

  it('grava a escolha e lê de volta', () => {
    const storage = criarArmazenamentoEmMemoria();
    expect(gravarItensPorPagina(storage, 5)).toBe(5);
    expect(storage.getItem(CHAVE_ITENS_POR_PAGINA)).toBe('5');
    expect(lerItensPorPagina(storage)).toBe(5);
  });

  it('valor gravado inválido (edição manual) volta ao padrão na leitura', () => {
    const storage = criarArmazenamentoEmMemoria();
    storage.setItem(CHAVE_ITENS_POR_PAGINA, '999');
    expect(lerItensPorPagina(storage)).toBe(25);
  });

  it('gravar um valor fora da lista grava o padrão', () => {
    const storage = criarArmazenamentoEmMemoria();
    expect(gravarItensPorPagina(storage, 1000)).toBe(25);
    expect(storage.getItem(CHAVE_ITENS_POR_PAGINA)).toBe('25');
  });

  it('armazenamento bloqueado: lê o padrão e não lança erro ao gravar', () => {
    expect(lerItensPorPagina(armazenamentoQueFalha)).toBe(25);
    expect(gravarItensPorPagina(armazenamentoQueFalha, 10)).toBe(10);
  });

  it('sem armazenamento (undefined): não quebra', () => {
    expect(lerItensPorPagina(undefined)).toBe(25);
    expect(gravarItensPorPagina(undefined, 50)).toBe(50);
  });
});

describe('rotulo do contador', () => {
  it('sem itens, não mostra texto', () => {
    expect(rotuloContador(0)).toBe('');
  });

  it('um item fica no singular; mais de um no plural', () => {
    expect(rotuloContador(1)).toBe('Mostrando 1 item');
    expect(rotuloContador(25)).toBe('Mostrando 25 itens');
  });

  it('valor inválido não mostra texto', () => {
    expect(rotuloContador(-3)).toBe('');
    expect(rotuloContador(NaN)).toBe('');
  });
});
