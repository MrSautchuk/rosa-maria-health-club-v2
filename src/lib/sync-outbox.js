// Guarda a fila do celular no navegador (ADR-0002 §1: a operação é gravada antes de mostrar o ✓, RNF-04).
// Usa localStorage (o ADR prevê IndexedDB; ver a pendência no relatório do card #77). A lógica da fila
// está em sync-queue.js, que não depende daqui.
import { enqueue } from './sync-queue.js';

export const OUTBOX_KEY = 'rm_outbox_v1';
export const OUTBOX_EVENT = 'rm:outbox';

const defaultStorage = () => (typeof localStorage === 'undefined' ? null : localStorage);

export function readQueue(storage = defaultStorage()) {
  if (!storage) return [];
  try {
    const data = JSON.parse(storage.getItem(OUTBOX_KEY) ?? '[]');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export function writeQueue(queue, storage = defaultStorage()) {
  if (!storage) return;
  storage.setItem(OUTBOX_KEY, JSON.stringify(queue));
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(OUTBOX_EVENT));
}

/** Grava a operação na fila (no armazenamento) antes de retornar: quem chama mostra o ✓ depois disso. */
export function enqueueOp(op, storage = defaultStorage()) {
  const queue = enqueue(readQueue(storage), op);
  writeQueue(queue, storage);
  return queue;
}

/** Tira a operação da fila (depois que o servidor respondeu direto, ou que ela foi recusada). */
export function removeOp(uid, storage = defaultStorage()) {
  writeQueue(readQueue(storage).filter((op) => op.op_uid !== uid), storage);
}
