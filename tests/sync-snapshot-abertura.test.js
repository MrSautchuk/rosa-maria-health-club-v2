// Cópia (snapshot) só na abertura do app: uma vez por carregamento, depois de a fila esvaziar.
import { describe, it, expect } from 'vitest';
import { snapshotDue, createSyncLoop } from '../src/lib/sync-loop.js';
import { DEVICE_KEY } from '../src/lib/device-token.js';
import { OUTBOX_KEY } from '../src/lib/sync-outbox.js';
import { makeOp } from '../src/lib/sync-queue.js';

const UID = '22222222-2222-4222-8222-222222222222';
const DEVICE = { device_id: 'dev-2', device_token: 'tok-2', name: 'iPhone' };

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: (k) => { data.delete(k); },
  };
}

const json = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => body });
const queueWithOne = () => JSON.stringify([makeOp('exercise_mark.undo', { mark_uid: UID }, { uid: UID })]);
const okPush = (uid) => json(200, { results: [{ op_uid: uid, result: 'applied', duplicate: false }] });

describe('regra pura: cópia só na abertura', () => {
  it('é devida só se ainda não foi baixada nesta abertura e a fila está vazia', () => {
    expect(snapshotDue({ snapshotDone: false, queue: [] })).toBe(true);
    expect(snapshotDue({ snapshotDone: true, queue: [] })).toBe(false);
    expect(snapshotDue({ snapshotDone: false, queue: [{ op_uid: UID }] })).toBe(false);
  });
});

describe('efeitos: cópia baixada uma vez por carregamento', () => {
  it('uma segunda rodada não baixa a cópia de novo', async () => {
    const storage = memoryStorage({ [DEVICE_KEY]: JSON.stringify(DEVICE) });
    const calls = [];
    const fetchImpl = async (url) => { calls.push(url); return json(200, { server_time: 't1' }); };
    const loop = createSyncLoop({ storage, fetchImpl, isOnline: () => true, target: null, doc: null });
    await loop.kick();
    await loop.kick();
    await loop.kick();
    expect(calls).toEqual(['/api/sync/snapshot']);
  });

  it('se a cópia falhar (500), a próxima rodada tenta de novo', async () => {
    const storage = memoryStorage({ [DEVICE_KEY]: JSON.stringify(DEVICE) });
    const calls = [];
    const responses = [json(500, {}), json(200, { server_time: 't2' })];
    const fetchImpl = async (url) => { calls.push(url); return responses.shift(); };
    const loop = createSyncLoop({ storage, fetchImpl, isOnline: () => true, target: null, doc: null });
    await loop.kick();
    await loop.kick();
    expect(calls).toEqual(['/api/sync/snapshot', '/api/sync/snapshot']);
    expect(JSON.parse(storage.getItem('rm_sync_meta_v1')).last_sync_at).toBe('t2');
  });

  it('com a fila que não esvazia, não baixa a cópia; baixa quando a fila esvazia', async () => {
    let now = 0;
    const storage = memoryStorage({ [DEVICE_KEY]: JSON.stringify(DEVICE), [OUTBOX_KEY]: queueWithOne() });
    const calls = [];
    const responses = [json(500, {}), okPush(UID), json(200, { server_time: 't3' })];
    const fetchImpl = async (url) => { calls.push(url); return responses.shift(); };
    const loop = createSyncLoop({ storage, fetchImpl, isOnline: () => true, target: null, doc: null, now: () => now });
    await loop.kick();
    expect(calls).toEqual(['/api/sync/push']);
    // Dentro da espera de 5 s nada é tentado.
    await loop.kick();
    expect(calls).toHaveLength(1);
    // Depois da espera: o push esvazia a fila e a cópia é baixada na mesma rodada.
    now = 6000;
    await loop.kick();
    expect(calls).toEqual(['/api/sync/push', '/api/sync/push', '/api/sync/snapshot']);
    expect(storage.getItem(OUTBOX_KEY)).toBe('[]');
  });

  it('um novo laço (novo carregamento) baixa a cópia de novo', async () => {
    const storage = memoryStorage({ [DEVICE_KEY]: JSON.stringify(DEVICE) });
    const calls = [];
    const fetchImpl = async (url) => { calls.push(url); return json(200, { server_time: 't4' }); };
    await createSyncLoop({ storage, fetchImpl, isOnline: () => true, target: null, doc: null }).kick();
    await createSyncLoop({ storage, fetchImpl, isOnline: () => true, target: null, doc: null }).kick();
    expect(calls).toEqual(['/api/sync/snapshot', '/api/sync/snapshot']);
  });
});
