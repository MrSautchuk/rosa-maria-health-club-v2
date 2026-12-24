// Laço de sincronização do celular (ADR-0002 §3). Quando roda: ao abrir, ao voltar o foco, ao ficar online,
// ao gravar uma marcação e a cada 30 s (se houver fila). Toda rodada envia a fila (push).
// A cópia (snapshot) é baixada só na abertura: uma vez por carregamento, depois de a fila esvaziar. Se a fila
// não esvaziar, tenta de novo na rodada seguinte até conseguir uma vez.
// Sem internet ou com falha, espera crescente (5 s, 15 s, 60 s). Sem sessão e sem token, não roda.
// Sair (flushOutbox) envia a fila antes de sair, com tempo máximo curto; a fila nunca é apagada aqui.
// NET-102: 2 minutos seguidos sem alcançar o servidor (rede ou 5xx) acende o aviso (nextUnreachableSince, net102Due).
// A parte pura (quando rodar, o que fazer depois de falhar, quando baixar a cópia) fica aqui em cima e é testada.
import { backoffMs, nextBatch, buildPushBody, applyResults, markAttempt } from './sync-queue.js';
import { readQueue, writeQueue, OUTBOX_EVENT } from './sync-outbox.js';
import { loadDevice, clearDevice, markRevoked } from './device-token.js';
import { META_KEY, applyWipe, copyOverLimit, measureCopy } from './local-copy.js';
import { planoApagarDoAparelho } from './saida-tela-erro.js';
import { getSyncStatus, publishSyncStatus, SYNC_RETRY_EVENT } from './sync-status.js';
import { withBgStore, defaultBgStore, reconcileOutbox, mirrorDevice, clearOutboxMirror } from './bg-sync-store.js';
import { requestBgSync } from './bg-sync-core.js';
import { purgeDeletedStudents } from './purge-cache-core.js';
import { armazenamentoLocal } from './armazenamento-local.js';

export { META_KEY };
export const SYNC_INTERVAL_MS = 30000;
export const INITIAL_STATE = Object.freeze({ failures: 0, nextAllowedAt: 0 });
/** Tempo máximo do envio ao tocar em Sair (espera curta). */
export const FLUSH_TIMEOUT_MS = 8000;
/** NET-102 (CA-16.4): 2 minutos seguidos sem falar com o servidor. */
export const NET102_AFTER_MS = 120000;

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

/** 401 do servidor nas rotas do celular = aparelho recusado. Revogado traz AUTH-305; sem token, SYNC-302. */
export const isRevoked = (status) => status === 401;

/** Código do corpo de um 401 (null se o corpo não vier ou não for JSON). Nunca lança. */
export async function revokedCodeOf(res) {
  try {
    const body = await res.json();
    return typeof body?.code === 'string' ? body.code : null;
  } catch {
    return null;
  }
}

/** Baixar a cópia agora? Só uma vez por carregamento do app (na abertura) e com a fila vazia. */
export function snapshotDue({ snapshotDone, queue }) {
  return !snapshotDone && snapshotAllowed(queue);
}

/**
 * Desde quando o celular não alcança o servidor. since = instante da primeira falha da sequência (null se
 * alcançou). Uma resposta de qualquer status abaixo de 500 conta como alcance (o servidor respondeu).
 */
export function nextUnreachableSince(since, reachable, now) {
  if (reachable) return null;
  return since ?? now;
}

/** NET-102 é devido? Só depois de NET102_AFTER_MS seguidos sem alcançar o servidor. */
export function net102Due(since, now) {
  return since !== null && now - since >= NET102_AFTER_MS;
}

const jsonHeaders = (token) => ({ Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' });

function withTimeout(promise, ms) {
  let timer;
  const limit = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('tempo esgotado')), Math.max(0, ms));
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

/**
 * Envia a fila inteira antes de sair (botão Sair). Para no primeiro erro, ao estourar o tempo ou se a fila
 * não andar. Não apaga a fila: o que sobra continua guardado neste celular.
 * @returns {Promise<{ remaining: number, ok: boolean, revoked: boolean, reason?: string }>}
 */
export async function flushOutbox({
  storage = armazenamentoLocal(),
  fetchImpl = (...args) => globalThis.fetch(...args),
  device,
  timeoutMs = FLUSH_TIMEOUT_MS,
  now = () => Date.now(),
  target = globalThis.window,
}) {
  const left = () => readQueue(storage).length;
  if (!device) return { remaining: left(), ok: false, revoked: false, reason: 'no-device' };
  if (left() === 0) return { remaining: 0, ok: true, revoked: false };
  const deadline = now() + timeoutMs;
  publishSyncStatus({ sending: true }, target);
  try {
    for (;;) {
      const queue = readQueue(storage);
      if (queue.length === 0) return { remaining: 0, ok: true, revoked: false };
      if (now() >= deadline) return { remaining: queue.length, ok: false, revoked: false, reason: 'timeout' };
      const batch = nextBatch(queue);
      let res;
      try {
        res = await withTimeout(fetchImpl('/api/sync/push', {
          method: 'POST',
          headers: jsonHeaders(device.device_token),
          body: JSON.stringify(buildPushBody(device.device_id, batch)),
        }), deadline - now());
      } catch {
        writeQueue(markAttempt(readQueue(storage), batch.map((op) => op.op_uid)), storage);
        return { remaining: left(), ok: false, revoked: false, reason: 'offline' };
      }
      if (isRevoked(res.status)) {
        return { remaining: left(), ok: false, revoked: true, reason: 'revoked', code: await revokedCodeOf(res) };
      }
      if (!res.ok) {
        writeQueue(markAttempt(readQueue(storage), batch.map((op) => op.op_uid)), storage);
        return { remaining: left(), ok: false, revoked: false, reason: 'server' };
      }
      const body = await res.json();
      const after = applyResults(readQueue(storage), body.results ?? []).queue;
      writeQueue(after, storage);
      if (after.length >= queue.length) return { remaining: after.length, ok: false, revoked: false, reason: 'stuck' };
    }
  } finally {
    publishSyncStatus({ sending: false }, target);
  }
}

/**
 * Cria o laço. Efeitos (rede, storage, eventos) entram por parâmetro para o teste trocar.
 * @returns {{ start(): void, stop(): void, kick(): void }}
 */
export function createSyncLoop({
  storage = armazenamentoLocal(),
  fetchImpl = (...args) => globalThis.fetch(...args),
  now = () => Date.now(),
  isOnline = () => (globalThis.navigator ? globalThis.navigator.onLine : true),
  target = globalThis.window,
  doc = globalThis.document,
  onRevoked = () => {},
  // Medida dos dados no celular (navigator.storage.estimate). Sem ela, não há aviso SYNC-301.
  estimate = () => globalThis.navigator?.storage?.estimate?.(),
  // Aluno excluído some também do cache offline, depois de uma cópia que deu certo (recebe os ids do snapshot).
  purgeCache = (ids) => purgeDeletedStudents({ activeIds: ids }),
} = {}) {
  let state = { ...INITIAL_STATE };
  let busy = false;
  let timer = null;
  let stopped = false;
  // Cada laço é um carregamento do app: a cópia é baixada uma vez por ele.
  let snapshotDone = false;
  // Início da sequência sem alcançar o servidor (NET-102) fica no estado publicado (sync-status.js), que é único.
  const setReach = (reachable) => {
    const current = getSyncStatus().unreachableSince;
    const next = nextUnreachableSince(current, reachable, now());
    if (next === current) return;
    publishSyncStatus({ unreachableSince: next }, target);
  };

  // Revogado no computador: a fila é descartada (o aviso sai por onRevoked) e a cópia some.
  const revoke = async (code = null) => {
    const discarded = readQueue(storage).length;
    clearDevice(storage);
    markRevoked(storage);
    stopped = true;
    // M7: aparelho revogado também perde as fotos (cache "fotos").
    await applyWipe(planoApagarDoAparelho(), storage);
    await withBgStore((store) => clearOutboxMirror(store));
    onRevoked(code ? { discarded, code } : { discarded });
  };

  // SYNC-301 (modelo-de-dados §6): mede depois de uma sincronização que deu certo. Falha de medida não conta
  // como falha de sincronização (não ativa a espera) e, sem medida, não avisa.
  async function checkStorage() {
    try {
      const bytes = await measureCopy(estimate);
      if (bytes === null) return;
      publishSyncStatus({ storageOver: copyOverLimit(bytes) }, target);
    } catch {
      // sem medida agora: a próxima sincronização tenta de novo
    }
  }

  // Ao abrir (ADR-0016): o que o service worker já confirmou sai da fila daqui. Depois, o espelho volta a
  // igualar a fila e o aparelho, e, se sobrou fila, pede o envio em segundo plano. Nunca apaga o que não foi confirmado.
  async function reconcileBg() {
    await withBgStore(async (store) => {
      const { queue, changed } = await reconcileOutbox(store, readQueue(storage));
      if (changed) writeQueue(queue, storage);
      await mirrorDevice(store, loadDevice(storage));
      if (queue.length > 0) requestBgSync();
    });
  }

  async function pushQueue(device) {
    const queue = readQueue(storage);
    const batch = nextBatch(queue);
    let res;
    publishSyncStatus({ sending: true }, target);
    try {
      res = await fetchImpl('/api/sync/push', {
        method: 'POST',
        headers: jsonHeaders(device.device_token),
        body: JSON.stringify(buildPushBody(device.device_id, batch)),
      });
    } catch {
      publishSyncStatus({ sending: false }, target);
      setReach(false);
      writeQueue(markAttempt(readQueue(storage), batch.map((op) => op.op_uid)), storage);
      state = afterFailure(state, now());
      return false;
    }
    publishSyncStatus({ sending: false }, target);
    if (isRevoked(res.status)) { setReach(true); await revoke(await revokedCodeOf(res)); return false; }
    setReach(res.status < 500);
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

  /** Baixa a cópia. true se ela foi gravada; false se falhou (a próxima rodada tenta de novo). */
  async function downloadCopy(device) {
    let res;
    try {
      res = await fetchImpl('/api/sync/snapshot', { headers: jsonHeaders(device.device_token) });
    } catch (err) {
      setReach(false);
      throw err;
    }
    if (isRevoked(res.status)) { setReach(true); await revoke(await revokedCodeOf(res)); return false; }
    setReach(res.status < 500);
    if (!res.ok) return false;
    const body = await res.json();
    storage.setItem(META_KEY, JSON.stringify({ last_sync_at: body.server_time }));
    // Falha aqui não desfaz a cópia: a próxima abertura tenta de novo a limpeza (idempotente).
    try {
      await purgeCache(Array.isArray(body.students) ? body.students.map((s) => s?.id) : null);
    } catch {
      // cache indisponível agora
    }
    return true;
  }

  async function cycle({ force = false } = {}) {
    const device = loadDevice(storage);
    const online = isOnline();
    // Offline não chega a tentar, mas para o NET-102 conta como sem alcançar o servidor.
    if (!online && device) setReach(false);
    // "Tentar de novo" (force) ignora a espera da última falha, mas não o resto.
    const at = force ? Math.max(now(), state.nextAllowedAt) : now();
    if (!canRun({ busy, online, hasDevice: !!device, now: at, nextAllowedAt: state.nextAllowedAt }) || stopped) return;
    busy = true;
    try {
      let synced = false;
      if (readQueue(storage).length > 0) {
        const pushed = await pushQueue(device);
        if (!pushed) return;
        synced = true;
      }
      if (snapshotDue({ snapshotDone, queue: readQueue(storage) })) {
        snapshotDone = await downloadCopy(device);
        synced = synced || snapshotDone;
      }
      if (synced) await checkStorage();
    } catch {
      state = afterFailure(state, now());
    } finally {
      busy = false;
    }
  }

  const kick = () => cycle();
  const retry = () => cycle({ force: true });
  const listen = (el, type, fn) => { if (el?.addEventListener) el.addEventListener(type, fn); };
  const unlisten = (el, type, fn) => { if (el?.removeEventListener) el.removeEventListener(type, fn); };
  const onVisible = () => { if (doc?.visibilityState === 'visible') kick(); };

  return {
    start() {
      stopped = false;
      listen(target, 'online', kick);
      listen(target, 'focus', kick);
      listen(target, OUTBOX_EVENT, kick);
      listen(target, SYNC_RETRY_EVENT, retry);
      listen(doc, 'visibilitychange', onVisible);
      timer = setInterval(kick, SYNC_INTERVAL_MS);
      // Com IndexedDB, reconcilia antes da primeira rodada; sem ele (testes, navegador antigo) envia no mesmo tick.
      if (defaultBgStore()) reconcileBg().then(kick);
      else kick();
    },
    stop() {
      clearInterval(timer);
      unlisten(target, 'online', kick);
      unlisten(target, 'focus', kick);
      unlisten(target, OUTBOX_EVENT, kick);
      unlisten(target, SYNC_RETRY_EVENT, retry);
      unlisten(doc, 'visibilitychange', onVisible);
      stopped = true;
    },
    kick,
  };
}
