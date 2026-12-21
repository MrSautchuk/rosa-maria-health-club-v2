// Laço de sincronização do celular (ADR-0002 §3): push da fila e, só depois de a fila esvaziar, o snapshot.
// Quando: ao abrir, ao voltar o foco, ao ficar online, ao gravar uma marcação e a cada 30 s.
// Sem internet ou com falha, espera crescente (5 s, 15 s, 60 s). Sem sessão e sem token, não roda.
// A parte pura (quando rodar, o que fazer depois de falhar) fica aqui em cima e é testada; o resto é efeito fino.
import { backoffMs, nextBatch, buildPushBody, applyResults, markAttempt } from './sync-queue.js';
import { readQueue, writeQueue, OUTBOX_EVENT } from './sync-outbox.js';
import { loadDevice, clearDevice, markRevoked } from './device-token.js';

export const SYNC_INTERVAL_MS = 30000;
export const META_KEY = 'rm_sync_meta_v1';
export const INITIAL_STATE = Object.freeze({ failures: 0, nextAllowedAt: 0 });

/** Pode rodar agora? Não se já está rodando, offline, sem aparelho ou antes da espera da última falha. */
export function canRun({ busy, online, hasDevice, now, nextAllowedAt }) {
  return !busy && online && hasDevice && now >= nextAllowedAt;
}

/** Estado depois de uma falha: mais uma tentativa e a próxima só depois da espera. */
export function afterFailure(state, now) {
  const failures = state.failures + 1;
  return { failures, nextAllowedAt: now + backoffMs(failures) };
}

/** A fila esvaziou? Só então a cópia pode ser baixada (ADR-0002 §3: a cópia nunca apaga o que não subiu). */
export function snapshotAllowed(queue) {
  return queue.length === 0;
}

/** 401 do servidor nas rotas do celular = aparelho revogado (SYNC-302). */
export const isRevoked = (status) => status === 401;

const jsonHeaders = (token) => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });

/**
 * Cria o laço. Efeitos (rede, storage, eventos) entram por parâmetro para o teste trocar.
 * @returns {{ start(): void, stop(): void, kick(): void }}
 */
export function createSyncLoop({
  storage = globalThis.localStorage,
  fetchImpl = (...args) => globalThis.fetch(...args),
  now = () => Date.now(),
  isOnline = () => (globalThis.navigator ? globalThis.navigator.onLine : true),
  target = globalThis.window,
  doc = globalThis.document,
  onRevoked = () => {},
} = {}) {
  let state = { ...INITIAL_STATE };
  let busy = false;
  let timer = null;
  let stopped = false;

  const revoke = () => {
    clearDevice(storage);
    markRevoked(storage);
    stopped = true;
    onRevoked();
  };

  async function pushQueue(device) {
    const queue = readQueue(storage);
    const batch = nextBatch(queue);
    let res;
    try {
      res = await fetchImpl('/api/sync/push', {
        method: 'POST',
        headers: jsonHeaders(device.device_token),
        body: JSON.stringify(buildPushBody(device.device_id, batch)),
      });
    } catch {
      writeQueue(markAttempt(readQueue(storage), batch.map((op) => op.op_uid)), storage);
      state = afterFailure(state, now());
      return false;
    }
    if (isRevoked(res.status)) { revoke(); return false; }
    if (!res.ok) {
      writeQueue(markAttempt(readQueue(storage), batch.map((op) => op.op_uid)), storage);
      state = afterFailure(state, now());
      return false;
    }
    const body = await res.json();
    writeQueue(applyResults(readQueue(storage), body.results ?? []).queue, storage);
    state = { ...INITIAL_STATE };
    return true;
  }

  async function downloadCopy(device) {
    const res = await fetchImpl('/api/sync/snapshot', { headers: jsonHeaders(device.device_token) });
    if (isRevoked(res.status)) { revoke(); return; }
    if (!res.ok) return;
    const body = await res.json();
    storage.setItem(META_KEY, JSON.stringify({ last_sync_at: body.server_time }));
  }

  async function cycle() {
    const device = loadDevice(storage);
    if (!canRun({ busy, online: isOnline(), hasDevice: !!device, now: now(), nextAllowedAt: state.nextAllowedAt }) || stopped) return;
    busy = true;
    try {
      if (readQueue(storage).length > 0) {
        const pushed = await pushQueue(device);
        if (!pushed) return;
      }
      if (snapshotAllowed(readQueue(storage))) await downloadCopy(device);
    } catch {
      state = afterFailure(state, now());
    } finally {
      busy = false;
    }
  }

  const kick = () => cycle();
  const listen = (el, type, fn) => { if (el?.addEventListener) el.addEventListener(type, fn); };
  const unlisten = (el, type, fn) => { if (el?.removeEventListener) el.removeEventListener(type, fn); };
  const onVisible = () => { if (doc?.visibilityState === 'visible') kick(); };

  return {
    start() {
      stopped = false;
      listen(target, 'online', kick);
      listen(target, 'focus', kick);
      listen(target, OUTBOX_EVENT, kick);
      listen(doc, 'visibilitychange', onVisible);
      timer = setInterval(kick, SYNC_INTERVAL_MS);
      kick();
    },
    stop() {
      clearInterval(timer);
      unlisten(target, 'online', kick);
      unlisten(target, 'focus', kick);
      unlisten(target, OUTBOX_EVENT, kick);
      unlisten(doc, 'visibilitychange', onVisible);
      stopped = true;
    },
    kick,
  };
}
