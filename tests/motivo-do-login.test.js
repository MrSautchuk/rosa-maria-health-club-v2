// Motivo do login (trava por ociosidade): grava, lê sem apagar, apaga e não volta depois de mostrado.
import { describe, it, expect } from 'vitest';
import {
  CHAVE_MOTIVO_LOGIN, MOTIVO_OCIOSIDADE, apagarMotivoLogin, armazenamentoDaSessao, gravarMotivoLogin, lerMotivoLogin,
  textoDoMotivo,
} from '../src/lib/motivo-do-login.js';
import { criarArmazenamentoEmMemoria } from '../src/lib/armazenamento-local.js';

describe('textoDoMotivo', () => {
  it('mostra a frase da trava por ociosidade (T-30)', () => {
    expect(textoDoMotivo(MOTIVO_OCIOSIDADE)).toBe('Usuário bloqueado por ociosidade.');
  });

  it('não tem texto para motivo desconhecido', () => {
    expect(textoDoMotivo('qualquer-coisa')).toBeNull();
    expect(textoDoMotivo('toString')).toBeNull();
    expect(textoDoMotivo(undefined)).toBeNull();
  });
});

describe('gravar, ler e apagar o motivo', () => {
  it('sem nada gravado, não há motivo', () => {
    expect(lerMotivoLogin(criarArmazenamentoEmMemoria())).toBeNull();
  });

  it('grava o motivo e lê de volta', () => {
    const storage = criarArmazenamentoEmMemoria();
    gravarMotivoLogin(storage, MOTIVO_OCIOSIDADE);
    expect(storage.getItem(CHAVE_MOTIVO_LOGIN)).toBe(MOTIVO_OCIOSIDADE);
    expect(lerMotivoLogin(storage)).toBe(MOTIVO_OCIOSIDADE);
  });

  it('ler não apaga: lendo de novo ainda devolve o motivo até apagar', () => {
    const storage = criarArmazenamentoEmMemoria();
    gravarMotivoLogin(storage, MOTIVO_OCIOSIDADE);
    expect(lerMotivoLogin(storage)).toBe(MOTIVO_OCIOSIDADE);
    expect(lerMotivoLogin(storage)).toBe(MOTIVO_OCIOSIDADE);
  });

  it('depois de apagar (mostrado uma vez), a leitura não devolve mais nada', () => {
    const storage = criarArmazenamentoEmMemoria();
    gravarMotivoLogin(storage, MOTIVO_OCIOSIDADE);
    apagarMotivoLogin(storage);
    expect(lerMotivoLogin(storage)).toBeNull();
  });

  it('não grava motivo desconhecido', () => {
    const storage = criarArmazenamentoEmMemoria();
    gravarMotivoLogin(storage, 'outro');
    expect(lerMotivoLogin(storage)).toBeNull();
    expect(storage.getItem(CHAVE_MOTIVO_LOGIN)).toBeNull();
  });

  it('ignora valor gravado que não é um motivo conhecido', () => {
    const storage = criarArmazenamentoEmMemoria();
    storage.setItem(CHAVE_MOTIVO_LOGIN, 'lixo');
    expect(lerMotivoLogin(storage)).toBeNull();
  });

  it('sem armazenamento, não quebra (nem grava, nem lê, nem apaga)', () => {
    expect(() => gravarMotivoLogin(undefined, MOTIVO_OCIOSIDADE)).not.toThrow();
    expect(lerMotivoLogin(undefined)).toBeNull();
    expect(() => apagarMotivoLogin(undefined)).not.toThrow();
  });

  it('armazenamento que falha ao gravar não impede a saída e não mostra motivo', () => {
    const quebrado = {
      getItem: () => { throw new Error('bloqueado'); },
      setItem: () => { throw new Error('cheio'); },
      removeItem: () => { throw new Error('bloqueado'); },
    };
    expect(() => gravarMotivoLogin(quebrado, MOTIVO_OCIOSIDADE)).not.toThrow();
    expect(lerMotivoLogin(quebrado)).toBeNull();
    expect(() => apagarMotivoLogin(quebrado)).not.toThrow();
  });
});

describe('armazenamentoDaSessao', () => {
  it('usa o sessionStorage do navegador quando ele funciona', () => {
    const ss = criarArmazenamentoEmMemoria();
    const storage = armazenamentoDaSessao({ sessionStorage: ss });
    expect(storage).toBe(ss);
  });

  it('com sessionStorage bloqueado (SecurityError), não lança e grava e lê pelo fallback', () => {
    const escopo = { get sessionStorage() { throw new Error('SecurityError'); } };
    let storage;
    expect(() => { storage = armazenamentoDaSessao(escopo); }).not.toThrow();
    gravarMotivoLogin(storage, MOTIVO_OCIOSIDADE);
    expect(lerMotivoLogin(storage)).toBe(MOTIVO_OCIOSIDADE);
    apagarMotivoLogin(storage);
    expect(lerMotivoLogin(storage)).toBeNull();
  });
});
