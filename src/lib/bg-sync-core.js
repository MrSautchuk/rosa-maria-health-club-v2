// Envio em segundo plano (Android com Background Sync; ADR-0016). Parte pura, sem DOM e sem React: o app
// usa estas funções e o service worker usa o MESMO código, empacotado pelo vite.config.js como
// dist/bg-sync-core.js (script clássico, global RmBgSync). Assim lote, resultado e revogação têm uma regra só.
// Sem Background Sync (iPhone) requestBgSync não faz nada e o envio segue com o app aberto (sync-loop.js).
import { nextBatch, buildPushBody, applyResults } from './sync-queue.js';
import { BG_STORE_OUTBOX, BG_STORE_DEVICE, BG_KEY_STATE, BG_KEY_DEVICE, emptyState } from './bg-sync-store.js';

export { createBgStore, defaultBgStore, withBgStore, reconcileOutbox, mirrorQueue, mirrorDevice, clearOutboxMirror } from './bg-sync-store.js';

export const BG_SYNC_TAG = 'rm-sync-push';

/**
 * O que fazer com a resposta do servidor a um lote.
 * 'ok' = seguir; 'revoked' = token recusado (401/403): para, sem repetir, sem apagar nada;
 * 'retry' = 5xx ou falha: o navegador tenta de novo depois; 'halt' = outro 4xx (ex.: formato): para e mantém a fila.
 */
export function pushOutcome(status, ok) {
  if (status === 401 || status === 403) return 'revoked';
  if (ok) return 'ok';
  if (!status || status >= 500) return 'retry';
  return 'halt';
}

/**
 * Estado depois da resposta do servidor: tira da fila o que teve resultado final (applied, conflict, rejected)
 * e anota o op_uid como confirmado. resolved = quantas operações foram confirmadas nesta resposta.
 */
export function applyPushResults(state, results) {
  const current = state ?? emptyState();
  const remaining = applyResults(current.queue, results).queue;
  const left = new Set(remaining.map((op) => op.op_uid));
  const newlyConfirmed = current.queue.filter((op) => !left.has(op.op_uid)).map((op) => op.op_uid);
  return {
    state: { queue: remaining, confirmed: [...new Set([...current.confirmed, ...newlyConfirmed])] },
    resolved: newlyConfirmed.length,
  };
}

/**
 * Envio feito pelo service worker: lê a fila e o aparelho do espelho e manda em lotes (até esvaziar).
 * Erro de rede ou 5xx lança (o navegador tenta de novo). Sem progresso num lote, para (status 'stuck').
 * @returns {Promise<{ status: 'done'|'revoked'|'halt'|'stuck'|'no-device', sent: number }>}
 */
export async function runBackgroundPush({ store, fetchImpl = (...args) => fetch(...args) }) {
  const device = await store.read(BG_STORE_DEVICE, BG_KEY_DEVICE);
  if (!device?.device_id || !device?.device_token) return { status: 'no-device', sent: 0 };
  let sent = 0;
  for (;;) {
    const state = (await store.read(BG_STORE_OUTBOX, BG_KEY_STATE)) ?? emptyState();
    if (state.queue.length === 0) return { status: 'done', sent };
    const res = await fetchImpl('/api/sync/push', {
      method: 'POST',
      headers: { Authorization: `Bearer ${device.device_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(buildPushBody(device.device_id, nextBatch(state.queue))),
    });
    const outcome = pushOutcome(res.status, res.ok);
    if (outcome === 'revoked') return { status: 'revoked', sent };
    if (outcome === 'halt') return { status: 'halt', sent };
    if (outcome === 'retry') throw new Error(`Envio em segundo plano: o servidor respondeu ${res.status}`);
    const body = await res.json();
    let resolved = 0;
    await store.update(BG_STORE_OUTBOX, BG_KEY_STATE, (cur) => {
      const next = applyPushResults(cur, body.results ?? []);
      resolved = next.resolved;
      return next.state;
    });
    if (resolved === 0) return { status: 'stuck', sent };
    sent += resolved;
  }
}

/**
 * Pede ao navegador o envio em segundo plano. Sem service worker ou sem SyncManager (iPhone, navegador antigo),
 * não faz nada e não dá erro. Resolve true se o registro foi aceito.
 */
export async function requestBgSync({
  nav = globalThis.navigator,
  hasSyncManager = typeof globalThis.SyncManager !== 'undefined',
} = {}) {
  if (!nav?.serviceWorker || !hasSyncManager) return false;
  try {
    const registration = await nav.serviceWorker.ready;
    await registration.sync.register(BG_SYNC_TAG);
    return true;
  } catch {
    return false;
  }
}

/** Pede o envio só depois que o espelho gravou (senão o service worker lê uma fila vazia). */
export function requestAfterMirror(mirrored, request = () => requestBgSync()) {
  return mirrored.then((ok) => (ok ? request() : false));
}
