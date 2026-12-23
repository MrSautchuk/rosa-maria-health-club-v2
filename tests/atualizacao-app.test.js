// Atualização do app: decisão de recarregar ou avisar (pura) e o controle do reload com navegador falso.
import { describe, it, expect } from 'vitest';
import {
  decidirAtualizacao, deveVerificarAoVoltar, criarAtualizacao, INTERVALO_VERIFICACAO_MS, TEXTOS_FAIXA_ATUALIZACAO,
} from '../src/lib/atualizacao-app.js';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** Navegador falso: service worker, registro, janela, documento e agendador, todos com contadores. */
function montar({ controller = null, fila = [], registroFalha = false } = {}) {
  const ouvintes = {};
  const docOuvintes = {};
  const agendados = [];
  const estado = { registros: [], updates: 0, reloads: 0, fila };
  const registro = {
    update() {
      estado.updates += 1;
      return Promise.resolve();
    },
  };
  const nav = {
    serviceWorker: {
      controller,
      addEventListener(tipo, fn) { ouvintes[tipo] = fn; },
      register(url, opcoes) {
        estado.registros.push({ url, opcoes });
        return registroFalha ? Promise.reject(new Error('offline')) : Promise.resolve(registro);
      },
    },
  };
  const doc = {
    visibilityState: 'visible',
    addEventListener(tipo, fn) { docOuvintes[tipo] = fn; },
  };
  const win = { location: { reload: () => { estado.reloads += 1; } } };
  const atualizacao = criarAtualizacao({
    nav,
    win,
    doc,
    storage: {},
    readQueue: () => estado.fila,
    agendar: (fn, ms) => agendados.push({ fn, ms }),
  });
  return { atualizacao, estado, nav, doc, ouvintes, docOuvintes, agendados };
}

describe('decidirAtualizacao', () => {
  it('sem marcações na fila, recarrega sozinho', () => {
    expect(decidirAtualizacao({ pendentes: 0 })).toBe('recarregar');
  });

  it('com marcações na fila, só avisa (não recarrega)', () => {
    expect(decidirAtualizacao({ pendentes: 1 })).toBe('avisar');
    expect(decidirAtualizacao({ pendentes: 5 })).toBe('avisar');
  });

  it('contagem que não é número conta como pendência: na dúvida, não recarrega', () => {
    expect(decidirAtualizacao({ pendentes: undefined })).toBe('avisar');
    expect(decidirAtualizacao({ pendentes: NaN })).toBe('avisar');
    expect(decidirAtualizacao()).toBe('avisar');
  });
});

describe('deveVerificarAoVoltar', () => {
  it('verifica só quando a aba volta a ficar visível', () => {
    expect(deveVerificarAoVoltar('visible')).toBe(true);
    expect(deveVerificarAoVoltar('hidden')).toBe(false);
  });
});

describe('criarAtualizacao', () => {
  it('registra /sw.js, verifica ao abrir e agenda a checagem a cada 30 min', async () => {
    const { atualizacao, estado, agendados } = montar();
    atualizacao.ligar();
    await flush();
    expect(estado.registros).toEqual([{ url: '/sw.js', opcoes: { scope: '/' } }]);
    expect(estado.updates).toBe(1);
    expect(agendados).toHaveLength(1);
    expect(agendados[0].ms).toBe(INTERVALO_VERIFICACAO_MS);
    expect(INTERVALO_VERIFICACAO_MS).toBe(30 * 60 * 1000);
  });

  it('ligar duas vezes não registra de novo', async () => {
    const { atualizacao, estado } = montar();
    atualizacao.ligar();
    atualizacao.ligar();
    await flush();
    expect(estado.registros).toHaveLength(1);
  });

  it('sem service worker no navegador, não faz nada e não dá erro', () => {
    const atualizacao = criarAtualizacao({
      nav: {},
      win: { location: { reload() {} } },
      doc: {},
      storage: {},
      readQueue: () => [],
      agendar: () => {},
    });
    expect(() => atualizacao.ligar()).not.toThrow();
    expect(atualizacao.faixaVisivel()).toBe(false);
  });

  it('falha ao registrar (offline) não derruba o app', async () => {
    const { atualizacao, estado } = montar({ registroFalha: true });
    expect(() => atualizacao.ligar()).not.toThrow();
    await flush();
    expect(estado.reloads).toBe(0);
  });

  it('volta para a aba verifica de novo; ir para segundo plano não verifica', async () => {
    const { atualizacao, estado, doc, docOuvintes } = montar();
    atualizacao.ligar();
    await flush();
    expect(estado.updates).toBe(1);
    doc.visibilityState = 'hidden';
    docOuvintes.visibilitychange();
    expect(estado.updates).toBe(1);
    doc.visibilityState = 'visible';
    docOuvintes.visibilitychange();
    expect(estado.updates).toBe(2);
  });

  it('primeira instalação (a página não tinha service worker) não recarrega nem mostra faixa', async () => {
    const { atualizacao, estado, ouvintes } = montar({ controller: null });
    atualizacao.ligar();
    ouvintes.controllerchange();
    await flush();
    expect(estado.reloads).toBe(0);
    expect(atualizacao.faixaVisivel()).toBe(false);
  });

  it('versão nova com a fila vazia recarrega a página', async () => {
    const { atualizacao, estado, ouvintes } = montar({ controller: {}, fila: [] });
    atualizacao.ligar();
    ouvintes.controllerchange();
    expect(estado.reloads).toBe(1);
    expect(atualizacao.faixaVisivel()).toBe(false);
  });

  it('versão nova com marcações na fila mostra a faixa e não recarrega sozinha', async () => {
    const { atualizacao, estado, ouvintes } = montar({ controller: {}, fila: [{ op_uid: 'a' }] });
    atualizacao.ligar();
    let avisos = 0;
    atualizacao.assinar(() => { avisos += 1; });
    ouvintes.controllerchange();
    expect(estado.reloads).toBe(0);
    expect(atualizacao.faixaVisivel()).toBe(true);
    expect(avisos).toBe(1);
  });

  it('com a faixa visível, o toque recarrega; a fila esvaziar depois não recarrega sozinha', () => {
    const { atualizacao, estado, ouvintes } = montar({ controller: {}, fila: [{ op_uid: 'a' }] });
    atualizacao.ligar();
    ouvintes.controllerchange();
    estado.fila.length = 0;
    ouvintes.controllerchange();
    expect(estado.reloads).toBe(0);
    atualizacao.pedirAtualizacao();
    expect(estado.reloads).toBe(1);
  });

  it('assinar devolve a função que cancela a assinatura', () => {
    const { atualizacao, ouvintes, estado } = montar({ controller: {}, fila: [{ op_uid: 'a' }] });
    atualizacao.ligar();
    let chamadas = 0;
    const cancelar = atualizacao.assinar(() => { chamadas += 1; });
    cancelar();
    ouvintes.controllerchange();
    expect(chamadas).toBe(0);
    expect(estado.reloads).toBe(0);
  });

  it('textos da faixa estão definidos (T-27)', () => {
    expect(TEXTOS_FAIXA_ATUALIZACAO.texto).toBe('Nova versão disponível');
    expect(TEXTOS_FAIXA_ATUALIZACAO.botao).toBe('Atualizar');
  });
});
