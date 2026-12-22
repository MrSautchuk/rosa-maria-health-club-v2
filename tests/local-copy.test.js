// Cópia local: o que sai com o logout, o que sai com a revogação e os avisos (funções puras e efeitos falsos).
import { describe, it, expect } from 'vitest';
import { logoutWarning, revokedNotice, wipePlan, applyWipe, META_KEY, API_CACHE } from '../src/lib/local-copy.js';
import { createSyncLoop } from '../src/lib/sync-loop.js';
import { DEVICE_KEY, REVOKED_KEY } from '../src/lib/device-token.js';
import { OUTBOX_KEY } from '../src/lib/sync-outbox.js';
import { makeOp } from '../src/lib/sync-queue.js';

const UID = '33333333-3333-4333-8333-333333333333';

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: (k) => { data.delete(k); },
  };
}

describe('avisos', () => {
  it('sair com fila vazia não pede confirmação', () => {
    expect(logoutWarning(0)).toBeNull();
  });

  it('sair com marcações pendentes pede confirmação, no singular e no plural', () => {
    expect(logoutWarning(1)).toBe('Há 1 marcação não enviada. Sair mesmo assim?');
    expect(logoutWarning(3)).toBe('Há 3 marcações não enviadas. Sair mesmo assim?');
  });

  it('revogação diz quantas marcações foram descartadas', () => {
    expect(revokedNotice(0)).toBe('Este celular foi desconectado pelo computador. Entre de novo para conectar.');
    expect(revokedNotice(1)).toBe('Este celular foi desconectado pelo computador. 1 marcação não enviada foi descartada. Entre de novo para conectar.');
    expect(revokedNotice(2)).toBe('Este celular foi desconectado pelo computador. 2 marcações não enviadas foram descartadas. Entre de novo para conectar.');
  });
});

describe('o que apagar', () => {
  it('sair apaga a cópia e o cache da API, mas mantém a fila e o aparelho', () => {
    const plan = wipePlan('logout');
    expect(plan.storageKeys).toEqual([META_KEY]);
    expect(plan.storageKeys).not.toContain(OUTBOX_KEY);
    expect(plan.storageKeys).not.toContain(DEVICE_KEY);
    expect(plan.cacheNames).toEqual([API_CACHE]);
  });

  it('revogação apaga a cópia, a fila e o cache da API', () => {
    const plan = wipePlan('revoked');
    expect(plan.storageKeys).toEqual(expect.arrayContaining([META_KEY, OUTBOX_KEY]));
    expect(plan.cacheNames).toEqual([API_CACHE]);
  });

  it('applyWipe remove as chaves e apaga o cache pelo nome', async () => {
    const storage = memoryStorage({ [META_KEY]: '{}', [OUTBOX_KEY]: '[]', [DEVICE_KEY]: '{}' });
    const deleted = [];
    const cacheStore = { delete: async (name) => { deleted.push(name); return true; } };
    await applyWipe(wipePlan('logout'), storage, cacheStore);
    expect(storage.getItem(META_KEY)).toBeNull();
    expect(storage.getItem(OUTBOX_KEY)).toBe('[]');
    expect(storage.getItem(DEVICE_KEY)).toBe('{}');
    expect(deleted).toEqual([API_CACHE]);
  });

  it('applyWipe sem API de cache não falha, e erro ao apagar um cache não para o resto', async () => {
    const storage = memoryStorage({ [META_KEY]: '{}' });
    await expect(applyWipe(wipePlan('logout'), storage, undefined)).resolves.toBeUndefined();
    await expect(applyWipe(wipePlan('logout'), storage, { delete: async () => { throw new Error('x'); } })).resolves.toBeUndefined();
    expect(storage.getItem(META_KEY)).toBeNull();
  });
});

describe('revogação pelo laço (401): descarta a fila com a contagem e apaga a cópia', () => {
  it('informa quantas marcações foram descartadas e limpa a fila e a cópia', async () => {
    const storage = memoryStorage({
      [DEVICE_KEY]: JSON.stringify({ device_id: 'd', device_token: 't', name: 'x' }),
      [OUTBOX_KEY]: JSON.stringify([makeOp('exercise_mark.undo', { mark_uid: UID }, { uid: UID })]),
      [META_KEY]: JSON.stringify({ last_sync_at: 'x' }),
    });
    let info = null;
    const loop = createSyncLoop({
      storage,
      fetchImpl: async () => ({ status: 401, ok: false, json: async () => ({}) }),
      isOnline: () => true,
      target: null,
      doc: null,
      onRevoked: (i) => { info = i; },
    });
    await loop.kick();
    expect(info).toEqual({ discarded: 1 });
    expect(storage.getItem(OUTBOX_KEY)).toBeNull();
    expect(storage.getItem(META_KEY)).toBeNull();
    expect(storage.getItem(DEVICE_KEY)).toBeNull();
    expect(storage.getItem(REVOKED_KEY)).toBe('1');
  });
});
