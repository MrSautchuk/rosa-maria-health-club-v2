// Código SYNC-301 (dados guardados no celular passaram de 40 MB): medida depois de sincronizar, aviso sem apagar.
// Regra em modelo-de-dados §6 (navigator.storage.estimate). Testes novos, card #26.
import { describe, it, expect, beforeEach } from 'vitest';
import { createSyncLoop } from '../src/lib/sync-loop.js';
import { COPY_LIMIT_BYTES, copyOverLimit, measureCopy } from '../src/lib/local-copy.js';
import { getSyncStatus, publishSyncStatus } from '../src/lib/sync-status.js';
import { DEVICE_KEY } from '../src/lib/device-token.js';
import { OUTBOX_KEY } from '../src/lib/sync-outbox.js';
import { makeOp } from '../src/lib/sync-queue.js';

const MB = 1024 * 1024;
const DEVICE = { device_id: 'dev-1', device_token: 'tok-1', name: 'Android' };
const json = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => body });

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
  };
}

// Servidor de faz de conta: aceita o envio e a cópia.
const server = (ops) => async (url) => {
  if (url === '/api/sync/push') return json(200, { results: ops.map((op) => ({ op_uid: op.op_uid, result: 'applied' })) });
  return json(200, { server_time: '2026-12-22T10:00:00.000Z' });
};

describe('limite e medida (funções puras)', () => {
  it('limite é 40 MB; acima dele aviso, até o limite não', () => {
    expect(COPY_LIMIT_BYTES).toBe(40 * MB);
    expect(copyOverLimit(40 * MB)).toBe(false);
    expect(copyOverLimit(40 * MB + 1)).toBe(true);
  });

  it('sem medida (null, NaN ou texto) não há aviso', () => {
    expect(copyOverLimit(null)).toBe(false);
    expect(copyOverLimit(Number.NaN)).toBe(false);
    expect(copyOverLimit('50000000')).toBe(false);
  });

  it('measureCopy lê o uso do navegador; sem uso informado devolve null', async () => {
    expect(await measureCopy(async () => ({ usage: 41 * MB, quota: 1e9 }))).toBe(41 * MB);
    expect(await measureCopy(async () => ({ quota: 1e9 }))).toBeNull();
    expect(await measureCopy(async () => undefined)).toBeNull();
  });
});

describe('laço: mede depois de sincronizar e publica o aviso', () => {
  beforeEach(() => {
    publishSyncStatus({ storageOver: false }, null);
  });

  const queueWith = (uid) => ({
    [DEVICE_KEY]: JSON.stringify(DEVICE),
    [OUTBOX_KEY]: JSON.stringify([makeOp('exercise_mark.undo', { mark_uid: uid }, { uid })]),
  });

  it('depois de um envio que deu certo, acima de 40 MB acende o aviso', async () => {
    const storage = memoryStorage(queueWith('op-a'));
    const loop = createSyncLoop({
      storage, fetchImpl: server([{ op_uid: 'op-a' }]), isOnline: () => true, target: null, doc: null,
      now: () => 0, estimate: async () => ({ usage: 41 * MB }),
    });
    await loop.kick();
    expect(getSyncStatus().storageOver).toBe(true);
  });

  it('abaixo do limite o aviso fica apagado, e a pendência não some', async () => {
    publishSyncStatus({ storageOver: true }, null);
    const storage = memoryStorage(queueWith('op-b'));
    const loop = createSyncLoop({
      storage, fetchImpl: server([{ op_uid: 'op-b' }]), isOnline: () => true, target: null, doc: null,
      now: () => 0, estimate: async () => ({ usage: 1 * MB }),
    });
    await loop.kick();
    expect(getSyncStatus().storageOver).toBe(false);
    expect(JSON.parse(storage.getItem(OUTBOX_KEY))).toEqual([]);
  });

  it('falha ao medir não ativa a espera da sincronização nem derruba o laço', async () => {
    const storage = memoryStorage(queueWith('op-c'));
    const loop = createSyncLoop({
      storage, fetchImpl: server([{ op_uid: 'op-c' }]), isOnline: () => true, target: null, doc: null,
      now: () => 0, estimate: async () => { throw new Error('sem medida'); },
    });
    await loop.kick();
    // Nova marcação logo depois: se a falha da medida tivesse virado falha de envio, esperaria 5 s (now fixo em 0).
    storage.setItem(OUTBOX_KEY, JSON.stringify([makeOp('exercise_mark.undo', { mark_uid: 'op-d' }, { uid: 'op-d' })]));
    let pushes = 0;
    const counting = async (url, opts) => { if (url === '/api/sync/push') pushes += 1; return server([{ op_uid: 'op-d' }])(url, opts); };
    const loop2 = createSyncLoop({
      storage, fetchImpl: counting, isOnline: () => true, target: null, doc: null,
      now: () => 0, estimate: async () => { throw new Error('sem medida'); },
    });
    await loop2.kick();
    expect(pushes).toBe(1);
    expect(getSyncStatus().storageOver).toBe(false);
  });

  it('navegador sem estimativa: nunca avisa', async () => {
    const storage = memoryStorage(queueWith('op-e'));
    const loop = createSyncLoop({
      storage, fetchImpl: server([{ op_uid: 'op-e' }]), isOnline: () => true, target: null, doc: null,
      now: () => 0, estimate: undefined,
    });
    await loop.kick();
    expect(getSyncStatus().storageOver).toBe(false);
  });
});
