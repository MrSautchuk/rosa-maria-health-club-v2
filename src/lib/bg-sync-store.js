// Espelho do celular em IndexedDB para o service worker (ADR-0016). O localStorage continua sendo a fonte da
// verdade (sync-outbox.js, device-token.js); aqui fica só uma cópia, porque o service worker não enxerga o
// localStorage. Banco "rm-bg", lojas "outbox" e "device".
// A loja "outbox" tem um registro só (chave "state") com a fila e a lista de op_uids que o servidor confirmou
// (resultado final). Um registro só = o service worker e o app mudam os dois na mesma transação.
// Sem este arquivo ninguém precisa de IndexedDB: a parte pura (sem navegador) é testada com um store falso.

export const BG_DB_NAME = 'rm-bg';
export const BG_DB_VERSION = 1;
export const BG_STORE_OUTBOX = 'outbox';
export const BG_STORE_DEVICE = 'device';
export const BG_KEY_STATE = 'state';
export const BG_KEY_DEVICE = 'current';

export const emptyState = () => ({ queue: [], confirmed: [] });

/** Estado com a fila nova; a lista de confirmados fica como estava. */
export function setQueue(state, queue) {
  return { ...(state ?? emptyState()), queue };
}

/** Espelho do aparelho: null apaga (aparelho desconectado). */
export function deviceValue(device) {
  return device ? { device_id: device.device_id, device_token: device.device_token, name: device.name ?? '' } : undefined;
}

/**
 * Reconciliação ao abrir o app (ADR-0016). Só sai da fila local o que o service worker CONFIRMOU (lista
 * confirmed). Uma operação que não está no espelho e não está confirmada continua na fila (nada se perde).
 * Regrava o espelho com a fila local já reconciliada e zera a lista de confirmados, tudo numa transação.
 * @returns {Promise<{ queue: object[], changed: boolean }>} changed = a fila local perdeu operações.
 */
export async function reconcileOutbox(store, localQueue) {
  let queue = localQueue;
  await store.update(BG_STORE_OUTBOX, BG_KEY_STATE, (cur) => {
    const state = cur ?? emptyState();
    const done = new Set(state.confirmed);
    queue = localQueue.filter((op) => !done.has(op.op_uid));
    return { queue, confirmed: [] };
  });
  return { queue, changed: queue.length !== localQueue.length };
}

/** Grava a fila inteira no espelho (depois de cada gravação da fila no localStorage). */
export function mirrorQueue(store, queue) {
  return store.update(BG_STORE_OUTBOX, BG_KEY_STATE, (cur) => setQueue(cur, queue));
}

/** Grava (ou apaga, com null) o aparelho no espelho. */
export function mirrorDevice(store, device) {
  return store.update(BG_STORE_DEVICE, BG_KEY_DEVICE, () => deviceValue(device));
}

/** Apaga a fila do espelho (revogação: a fila local também some). */
export function clearOutboxMirror(store) {
  return store.update(BG_STORE_OUTBOX, BG_KEY_STATE, () => undefined);
}

/**
 * Wrapper fino de IndexedDB com duas operações: read(loja, chave) e update(loja, chave, fn).
 * update lê o valor atual, chama fn(atual) e grava o resultado na mesma transação; fn devolver undefined apaga a chave.
 */
export function createBgStore(idb) {
  let dbPromise = null;
  const db = () => {
    dbPromise ??= new Promise((resolve, reject) => {
      const req = idb.open(BG_DB_NAME, BG_DB_VERSION);
      req.onupgradeneeded = () => {
        for (const name of [BG_STORE_OUTBOX, BG_STORE_DEVICE]) {
          if (!req.result.objectStoreNames.contains(name)) req.result.createObjectStore(name);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }).catch((err) => {
      dbPromise = null; // a próxima operação tenta abrir de novo
      throw err;
    });
    return dbPromise;
  };
  return {
    async read(storeName, key) {
      const database = await db();
      return new Promise((resolve, reject) => {
        const req = database.transaction(storeName, 'readonly').objectStore(storeName).get(key);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    },
    async update(storeName, key, fn) {
      const database = await db();
      return new Promise((resolve, reject) => {
        const tx = database.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const get = store.get(key);
        get.onsuccess = () => {
          const next = fn(get.result);
          if (next === undefined) store.delete(key);
          else store.put(next, key);
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    },
  };
}

let appStore;
/** Store do app; null onde não há IndexedDB (testes em node, navegador sem IndexedDB). */
export function defaultBgStore() {
  if (typeof indexedDB === 'undefined') return null;
  appStore ??= createBgStore(indexedDB);
  return appStore;
}

/**
 * Roda uma gravação no espelho sem atrapalhar o app: resolve true se gravou, false se não havia IndexedDB
 * ou se falhou (a fila do localStorage segue valendo).
 */
export function withBgStore(action) {
  const store = defaultBgStore();
  if (!store) return Promise.resolve(false);
  return Promise.resolve()
    .then(() => action(store))
    .then(() => true, () => false);
}
