// Laço de sincronização do celular (ADR-0002 §3): regras puras e efeitos com storage e fetch falsos.
import { describe, it, expect } from 'vitest';
import {
  canRun, afterFailure, snapshotAllowed, isRevoked, createSyncLoop, INITIAL_STATE, META_KEY,
} from '../src/lib/sync-loop.js';
import { DEVICE_KEY, REVOKED_KEY } from '../src/lib/device-token.js';
import { OUTBOX_KEY } from '../src/lib/sync-outbox.js';
import { makeOp } from '../src/lib/sync-queue.js';

const UID = '11111111-1111-4111-8111-111111111111';
const DEVICE = { device_id: 'dev-1', device_token: 'tok-1', name: 'Android' };

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: (k) => { data.delete(k); },
    raw: data,
  };
}

const json = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => body });

describe('regras puras do laço', () => {
  it('só roda com aparelho, online, livre e depois da espera', () => {
    const base = { busy: false, online: true, hasDevice: true, now: 1000, nextAllowedAt: 0 };
    expect(canRun(base)).toBe(true);
    expect(canRun({ ...base, online: false })).toBe(false);
    expect(canRun({ ...base, hasDevice: false })).toBe(false);
    expect(canRun({ ...base, busy: true })).toBe(false);
    expect(canRun({ ...base, nextAllowedAt: 2000 })).toBe(false);
  });

  it('falha aumenta a espera: 5 s, 15 s, 60 s', () => {
    let state = { ...INITIAL_STATE };
    const waits = [];
    for (let i = 0; i < 3; i += 1) {
      state = afterFailure(state, 0);
      waits.push(state.nextAllowedAt);
    }
    expect(waits).toEqual([5000, 15000, 60000]);
    expect(state.failures).toBe(3);
  });

  it('a cópia só é baixada com a fila vazia, e 401 é aparelho revogado', () => {
    expect(snapshotAllowed([])).toBe(true);
    expect(snapshotAllowed([{ op_uid: UID }])).toBe(false);
    expect(isRevoked(401)).toBe(true);
    expect(isRevoked(500)).toBe(false);
  });
});

describe('efeitos do laço (storage e fetch falsos)', () => {
  it('envia a fila e, depois, baixa a cópia', async () => {
    const storage = memoryStorage({
      [DEVICE_KEY]: JSON.stringify(DEVICE),
      [OUTBOX_KEY]: JSON.stringify([makeOp('exercise_mark.undo', { mark_uid: UID }, { uid: UID })]),
    });
    const calls = [];
    const fetchImpl = async (url, init) => {
      calls.push([url, init?.method ?? 'GET']);
      if (url === '/api/sync/push') return json(200, { results: [{ op_uid: UID, result: 'applied', duplicate: false }] });
      return json(200, { server_time: '2026-12-20T10:00:00.000Z' });
    };
    const loop = createSyncLoop({ storage, fetchImpl, isOnline: () => true, target: null, doc: null });
    await loop.kick();
    expect(calls).toEqual([['/api/sync/push', 'POST'], ['/api/sync/snapshot', 'GET']]);
    expect(JSON.parse(storage.getItem(OUTBOX_KEY))).toEqual([]);
    expect(JSON.parse(storage.getItem(META_KEY)).last_sync_at).toBe('2026-12-20T10:00:00.000Z');
  });

  it('sem internet na hora do envio: a operação fica na fila e não baixa a cópia', async () => {
    const storage = memoryStorage({
      [DEVICE_KEY]: JSON.stringify(DEVICE),
      [OUTBOX_KEY]: JSON.stringify([makeOp('exercise_mark.undo', { mark_uid: UID }, { uid: UID })]),
    });
    const calls = [];
    const fetchImpl = async (url) => { calls.push(url); throw new TypeError('offline'); };
    const loop = createSyncLoop({ storage, fetchImpl, isOnline: () => true, target: null, doc: null, now: () => 0 });
    await loop.kick();
    expect(calls).toEqual(['/api/sync/push']);
    const queue = JSON.parse(storage.getItem(OUTBOX_KEY));
    expect(queue).toHaveLength(1);
    expect(queue[0].attempts).toBe(1);
    // Dentro da espera de 5 s nada é tentado de novo.
    await loop.kick();
    expect(calls).toHaveLength(1);
  });

  it('aparelho revogado (401): esquece o token, marca a revogação e para', async () => {
    const storage = memoryStorage({ [DEVICE_KEY]: JSON.stringify(DEVICE) });
    let revoked = false;
    const fetchImpl = async () => json(401, { code: 'SYNC-302' });
    const loop = createSyncLoop({ storage, fetchImpl, isOnline: () => true, target: null, doc: null, onRevoked: () => { revoked = true; } });
    await loop.kick();
    expect(revoked).toBe(true);
    expect(storage.getItem(DEVICE_KEY)).toBeNull();
    expect(storage.getItem(REVOKED_KEY)).toBe('1');
  });

  it('sem aparelho registrado não chama a rede', async () => {
    const storage = memoryStorage({ [OUTBOX_KEY]: JSON.stringify([makeOp('exercise_mark.undo', { mark_uid: UID }, { uid: UID })]) });
    let called = false;
    const loop = createSyncLoop({ storage, fetchImpl: async () => { called = true; return json(200, {}); }, isOnline: () => true, target: null, doc: null });
    await loop.kick();
    expect(called).toBe(false);
  });
});
