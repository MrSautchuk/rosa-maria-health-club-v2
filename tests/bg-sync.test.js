// Envio em segundo plano (ADR-0016): espelho, envio do service worker, revogação, reconciliação e registro.
// Sem navegador: o store e o fetch entram por parâmetro.
import { describe, it, expect } from 'vitest';
import { makeOp } from '../src/lib/sync-queue.js';
import {
  pushOutcome, applyPushResults, runBackgroundPush, requestBgSync, requestAfterMirror, BG_SYNC_TAG,
} from '../src/lib/bg-sync-core.js';
import {
  reconcileOutbox, mirrorQueue, mirrorDevice, clearOutboxMirror, BG_STORE_OUTBOX, BG_STORE_DEVICE,
  BG_KEY_STATE, BG_KEY_DEVICE,
} from '../src/lib/bg-sync-store.js';

const uid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const opAt = (n, iso = `2026-12-20T10:00:${String(n % 60).padStart(2, '0')}.000Z`) => ({
  ...makeOp('attendance.set', { appointment_id: n, status: 'presente' }, { uid: uid(n), now: new Date(iso), baseVersion: 0 }),
});
const DEVICE = { device_id: 7, device_token: 'token-do-aparelho', name: 'Celular da Rosa' };

/** Store falso com a mesma forma do wrapper de IndexedDB (read e update; undefined apaga). */
function memStore(seed = {}) {
  const data = new Map(Object.entries(seed).map(([k, v]) => [k, v]));
  const key = (storeName, k) => `${storeName}/${k}`;
  return {
    data,
    async read(storeName, k) {
      const value = data.get(key(storeName, k));
      return value === undefined ? undefined : structuredClone(value);
    },
    async update(storeName, k, fn) {
      const next = fn(structuredClone(data.get(key(storeName, k))));
      if (next === undefined) data.delete(key(storeName, k));
      else data.set(key(storeName, k), structuredClone(next));
    },
  };
}

const withState = (queue, confirmed = []) => ({ [`${BG_STORE_OUTBOX}/${BG_KEY_STATE}`]: { queue, confirmed } });
const withDevice = (device = DEVICE) => ({ [`${BG_STORE_DEVICE}/${BG_KEY_DEVICE}`]: device });
const stateOf = (store) => store.data.get(`${BG_STORE_OUTBOX}/${BG_KEY_STATE}`);

/** fetch falso: cada chamada responde com o que a função `reply` devolver (ou lança, para simular rede caída). */
function fakeFetch(reply) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push({ url, init, body });
    return reply(calls.length, body);
  };
  return { calls, fetchImpl };
}
const serverOk = (resultsFor) => (_n, body) => ({
  status: 200, ok: true, json: async () => ({ results: resultsFor(body.ops) }),
});
const serverStatus = (status) => () => ({ status, ok: false, json: async () => ({}) });
const allApplied = (ops) => ops.map((op) => ({ op_uid: op.op_uid, result: 'applied', duplicate: false }));

describe('pushOutcome (o que fazer com a resposta do servidor)', () => {
  it('401 e 403 são token recusado: para sem repetir', () => {
    expect(pushOutcome(401, false)).toBe('revoked');
    expect(pushOutcome(403, false)).toBe('revoked');
  });
  it('200 segue', () => {
    expect(pushOutcome(200, true)).toBe('ok');
  });
  it('5xx e falha sem status repetem', () => {
    expect(pushOutcome(500, false)).toBe('retry');
    expect(pushOutcome(503, false)).toBe('retry');
    expect(pushOutcome(undefined, false)).toBe('retry');
  });
  it('outro 4xx (ex.: formato, SYNC-201) para sem repetir e mantém a fila', () => {
    expect(pushOutcome(400, false)).toBe('halt');
  });
});

describe('applyPushResults (lote e resultado, parte pura)', () => {
  it('applied, conflict e rejected são finais: saem da fila e viram confirmados', () => {
    const a = opAt(1);
    const b = opAt(2);
    const c = opAt(3);
    const results = [
      { op_uid: a.op_uid, result: 'applied' },
      { op_uid: b.op_uid, result: 'conflict' },
      { op_uid: c.op_uid, result: 'rejected' },
    ];
    const next = applyPushResults({ queue: [a, b, c], confirmed: [] }, results);
    expect(next.state.queue).toEqual([]);
    expect(next.state.confirmed).toEqual([a.op_uid, b.op_uid, c.op_uid]);
    expect(next.resolved).toBe(3);
  });

  it('operação sem resultado final continua na fila', () => {
    const a = opAt(1);
    const b = opAt(2);
    const next = applyPushResults({ queue: [a, b], confirmed: [] }, [{ op_uid: a.op_uid, result: 'applied' }]);
    expect(next.state.queue.map((op) => op.op_uid)).toEqual([b.op_uid]);
    expect(next.resolved).toBe(1);
  });

  it('não repete um uid já confirmado na lista', () => {
    const a = opAt(1);
    const next = applyPushResults({ queue: [a], confirmed: [a.op_uid] }, [{ op_uid: a.op_uid, result: 'applied' }]);
    expect(next.state.confirmed).toEqual([a.op_uid]);
  });
});

describe('espelho (IndexedDB do app, com store falso)', () => {
  it('grava a fila inteira e mantém a lista de confirmados', async () => {
    const store = memStore(withState([], [uid(9)]));
    const queue = [opAt(1), opAt(2)];
    await mirrorQueue(store, queue);
    expect(stateOf(store)).toEqual({ queue, confirmed: [uid(9)] });
  });

  it('grava o aparelho e apaga com null (desconectado)', async () => {
    const store = memStore();
    await mirrorDevice(store, DEVICE);
    expect(store.data.get(`${BG_STORE_DEVICE}/${BG_KEY_DEVICE}`)).toEqual(DEVICE);
    await mirrorDevice(store, null);
    expect(store.data.has(`${BG_STORE_DEVICE}/${BG_KEY_DEVICE}`)).toBe(false);
  });

  it('clearOutboxMirror apaga a fila do espelho (revogação)', async () => {
    const store = memStore(withState([opAt(1)]));
    await clearOutboxMirror(store);
    expect(store.data.has(`${BG_STORE_OUTBOX}/${BG_KEY_STATE}`)).toBe(false);
  });
});

describe('envio do service worker (runBackgroundPush)', () => {
  it('sem aparelho no espelho não envia nada', async () => {
    const store = memStore(withState([opAt(1)]));
    const { calls, fetchImpl } = fakeFetch(serverOk(allApplied));
    const res = await runBackgroundPush({ store, fetchImpl });
    expect(res).toEqual({ status: 'no-device', sent: 0 });
    expect(calls).toHaveLength(0);
  });

  it('envia no formato do servidor, com o Bearer do aparelho, na ordem de envio, e tira o confirmado do espelho', async () => {
    const late = opAt(2, '2026-12-20T11:00:00.000Z');
    const early = opAt(1, '2026-12-20T09:00:00.000Z');
    const store = memStore({ ...withState([late, early]), ...withDevice() });
    const { calls, fetchImpl } = fakeFetch(serverOk(allApplied));
    const res = await runBackgroundPush({ store, fetchImpl });
    expect(res).toEqual({ status: 'done', sent: 2 });
    expect(calls[0].url).toBe('/api/sync/push');
    expect(calls[0].init.method).toBe('POST');
    expect(calls[0].init.headers.Authorization).toBe('Bearer token-do-aparelho');
    expect(calls[0].body.device_id).toBe(7);
    expect(calls[0].body.ops.map((op) => op.op_uid)).toEqual([early.op_uid, late.op_uid]);
    expect(calls[0].body.ops[0]).not.toHaveProperty('attempts');
    expect(stateOf(store).queue).toEqual([]);
    expect([...stateOf(store).confirmed].sort()).toEqual([early.op_uid, late.op_uid].sort());
  });

  it('manda em lotes de 100: 150 operações viram duas chamadas', async () => {
    const ops = Array.from({ length: 150 }, (_, i) => opAt(i + 1));
    const store = memStore({ ...withState(ops), ...withDevice() });
    const { calls, fetchImpl } = fakeFetch(serverOk(allApplied));
    const res = await runBackgroundPush({ store, fetchImpl });
    expect(calls).toHaveLength(2);
    expect(calls[0].body.ops).toHaveLength(100);
    expect(calls[1].body.ops).toHaveLength(50);
    expect(res).toEqual({ status: 'done', sent: 150 });
  });

  it('401 para sem repetir e deixa a fila no espelho (nada se apaga)', async () => {
    const op = opAt(1);
    const store = memStore({ ...withState([op]), ...withDevice() });
    const { calls, fetchImpl } = fakeFetch(serverStatus(401));
    const res = await runBackgroundPush({ store, fetchImpl });
    expect(res.status).toBe('revoked');
    expect(calls).toHaveLength(1);
    expect(stateOf(store).queue).toEqual([op]);
  });

  it('403 também para sem repetir', async () => {
    const store = memStore({ ...withState([opAt(1)]), ...withDevice() });
    const { calls, fetchImpl } = fakeFetch(serverStatus(403));
    expect((await runBackgroundPush({ store, fetchImpl })).status).toBe('revoked');
    expect(calls).toHaveLength(1);
  });

  it('falha de rede lança (o navegador tenta de novo) e não mexe no espelho', async () => {
    const op = opAt(1);
    const store = memStore({ ...withState([op]), ...withDevice() });
    const fetchImpl = async () => { throw new TypeError('Failed to fetch'); };
    await expect(runBackgroundPush({ store, fetchImpl })).rejects.toThrow('Failed to fetch');
    expect(stateOf(store).queue).toEqual([op]);
  });

  it('5xx lança para o navegador repetir', async () => {
    const store = memStore({ ...withState([opAt(1)]), ...withDevice() });
    const { fetchImpl } = fakeFetch(serverStatus(500));
    await expect(runBackgroundPush({ store, fetchImpl })).rejects.toThrow('500');
  });

  it('400 para sem lançar e mantém a fila', async () => {
    const op = opAt(1);
    const store = memStore({ ...withState([op]), ...withDevice() });
    const { calls, fetchImpl } = fakeFetch(serverStatus(400));
    expect((await runBackgroundPush({ store, fetchImpl })).status).toBe('halt');
    expect(calls).toHaveLength(1);
    expect(stateOf(store).queue).toEqual([op]);
  });

  it('servidor que não resolve nenhuma operação para sem laço infinito', async () => {
    const op = opAt(1);
    const store = memStore({ ...withState([op]), ...withDevice() });
    const { calls, fetchImpl } = fakeFetch(serverOk(() => []));
    const res = await runBackgroundPush({ store, fetchImpl });
    expect(res.status).toBe('stuck');
    expect(calls).toHaveLength(1);
    expect(stateOf(store).queue).toEqual([op]);
  });

  it('operação enfileirada durante o envio não se perde', async () => {
    const first = opAt(1);
    const store = memStore({ ...withState([first]), ...withDevice() });
    const newcomer = opAt(2);
    const { fetchImpl } = fakeFetch((n, body) => {
      if (n === 1) {
        // o app grava uma operação nova enquanto o lote está no ar
        store.data.set(`${BG_STORE_OUTBOX}/${BG_KEY_STATE}`, { queue: [first, newcomer], confirmed: [] });
      }
      return { status: 200, ok: true, json: async () => ({ results: allApplied(body.ops) }) };
    });
    const res = await runBackgroundPush({ store, fetchImpl });
    expect(res.status).toBe('done');
    expect(stateOf(store).queue).toEqual([]);
    expect(stateOf(store).confirmed).toContain(first.op_uid);
  });
});

describe('reconciliação ao abrir o app', () => {
  it('tira da fila local só o que o service worker confirmou, e zera a lista', async () => {
    const a = opAt(1);
    const b = opAt(2);
    const c = opAt(3);
    const store = memStore(withState([b], [a.op_uid, c.op_uid]));
    const { queue, changed } = await reconcileOutbox(store, [a, b, c]);
    expect(queue).toEqual([b]);
    expect(changed).toBe(true);
    expect(stateOf(store)).toEqual({ queue: [b], confirmed: [] });
  });

  it('operação que não está no espelho e não foi confirmada continua na fila (nada se perde)', async () => {
    const a = opAt(1);
    const orphan = opAt(2);
    const store = memStore(withState([a]));
    const { queue, changed } = await reconcileOutbox(store, [a, orphan]);
    expect(queue).toEqual([a, orphan]);
    expect(changed).toBe(false);
  });

  it('uid confirmado que não está mais na fila local não muda nada e a lista é zerada', async () => {
    const a = opAt(1);
    const store = memStore(withState([], [uid(99)]));
    const { queue, changed } = await reconcileOutbox(store, [a]);
    expect(queue).toEqual([a]);
    expect(changed).toBe(false);
    expect(stateOf(store).confirmed).toEqual([]);
  });

  it('ponta a ponta: o service worker envia A e B com o app fechado; ao reabrir, a fila local fica só com C', async () => {
    const a = opAt(1);
    const b = opAt(2);
    const c = opAt(3); // C foi gravada no localStorage, mas o espelho ainda não tinha
    const store = memStore({ ...withState([a, b]), ...withDevice() });
    const { fetchImpl } = fakeFetch(serverOk(allApplied));
    expect((await runBackgroundPush({ store, fetchImpl })).status).toBe('done');
    // o app abre com a fila local inteira (a, b, c)
    const { queue, changed } = await reconcileOutbox(store, [a, b, c]);
    expect(queue).toEqual([c]);
    expect(changed).toBe(true);
    expect(stateOf(store)).toEqual({ queue: [c], confirmed: [] });
  });

  it('reenviar uma operação já confirmada não duplica: o servidor devolve duplicate (op_uid é a chave)', () => {
    const a = opAt(1);
    const dup = applyPushResults({ queue: [a], confirmed: [] }, [{ op_uid: a.op_uid, result: 'applied', duplicate: true }]);
    expect(dup.state.queue).toEqual([]);
    expect(dup.state.confirmed).toEqual([a.op_uid]);
  });
});

describe('registro do envio em segundo plano', () => {
  it('sem service worker ou sem SyncManager não faz nada e não dá erro', async () => {
    expect(await requestBgSync({ nav: undefined, hasSyncManager: true })).toBe(false);
    expect(await requestBgSync({ nav: {}, hasSyncManager: true })).toBe(false);
    expect(await requestBgSync({ nav: { serviceWorker: { ready: Promise.resolve({}) } }, hasSyncManager: false })).toBe(false);
  });

  it('com suporte registra a tag rm-sync-push', async () => {
    const tags = [];
    const nav = { serviceWorker: { ready: Promise.resolve({ sync: { register: async (tag) => tags.push(tag) } }) } };
    expect(await requestBgSync({ nav, hasSyncManager: true })).toBe(true);
    expect(tags).toEqual([BG_SYNC_TAG]);
    expect(BG_SYNC_TAG).toBe('rm-sync-push');
  });

  it('falha ao registrar devolve false, sem lançar', async () => {
    const nav = { serviceWorker: { ready: Promise.resolve({ sync: { register: async () => { throw new Error('negado'); } } }) } };
    expect(await requestBgSync({ nav, hasSyncManager: true })).toBe(false);
  });

  it('só pede o envio depois que o espelho gravou', async () => {
    let finish;
    const mirrored = new Promise((resolve) => { finish = resolve; });
    let asked = 0;
    const done = requestAfterMirror(mirrored, () => { asked += 1; return true; });
    expect(asked).toBe(0);
    finish(true);
    expect(await done).toBe(true);
    expect(asked).toBe(1);
  });

  it('se o espelho falhou, não pede o envio', async () => {
    let asked = 0;
    const result = await requestAfterMirror(Promise.resolve(false), () => { asked += 1; });
    expect(result).toBe(false);
    expect(asked).toBe(0);
  });
});
