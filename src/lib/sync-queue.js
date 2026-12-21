// Fila de envio do celular (ADR-0002 §2, §3, §5). Funções puras: não tocam no navegador nem na rede,
// então são testadas direto em tests/sync-queue.test.js. O armazenamento fica em sync-outbox.js.
import { newUid } from './uid.js';

export const SYNC_FORMAT = 1;
export const BATCH_SIZE = 100;
// Espera crescente entre tentativas sem internet (ADR-0002 §3): 5 s, 15 s, depois 60 s.
export const RETRY_DELAYS_MS = Object.freeze([5000, 15000, 60000]);
export const OP_KINDS = Object.freeze([
  'attendance.set', 'exercise_mark.set', 'exercise_mark.undo', 'assessment.create',
]);

/**
 * Operação nova, pronta para a fila. op_uid é a chave de idempotência (RNF-05).
 * @param {string} kind um de OP_KINDS
 * @param {object} payload conteúdo da operação (depende do kind)
 * @param {{ now?: Date, uid?: string, baseVersion?: number }} [options]
 */
export function makeOp(kind, payload, { now = new Date(), uid = newUid(), baseVersion } = {}) {
  if (!OP_KINDS.includes(kind)) throw new Error(`Tipo de operação desconhecido: ${kind}`);
  const op = { op_uid: uid, format: SYNC_FORMAT, kind, created_at: now.toISOString(), payload };
  if (baseVersion !== undefined) op.base_version = baseVersion;
  return op;
}

/** Acrescenta ao fim da fila. Operação com o mesmo op_uid já na fila não entra duas vezes. Não altera a fila recebida. */
export function enqueue(queue, op) {
  if (queue.some((item) => item.op_uid === op.op_uid)) return queue;
  return [...queue, { ...op, attempts: 0 }];
}

/** Ordem de envio: pela hora em que a operação foi feita no celular; empate mantém a ordem da fila. */
export function sendOrder(queue) {
  return queue
    .map((op, index) => ({ op, index }))
    .sort((a, b) => (a.op.created_at < b.op.created_at ? -1 : a.op.created_at > b.op.created_at ? 1 : a.index - b.index))
    .map(({ op }) => op);
}

// Só o que vai na rede: o contador de tentativas é local.
const toWire = (item) => Object.fromEntries(Object.entries(item).filter(([key]) => key !== 'attempts'));

/** Próximo lote (até 100 operações) na ordem de envio, já no formato do servidor. */
export function nextBatch(queue, size = BATCH_SIZE) {
  return sendOrder(queue).slice(0, size).map(toWire);
}

/** Corpo de POST /sync/push para um lote. */
export function buildPushBody(deviceId, batch) {
  return { device_id: deviceId, ops: batch };
}

/**
 * Aplica o resultado do servidor. applied, conflict e rejected são finais: a operação sai da fila.
 * @returns {{ queue: object[], settled: object[] }} settled = resultados que pedem atenção da Rosa
 * (conflict e rejected), para a tela mostrar.
 */
export function applyResults(queue, results) {
  const finalByUid = new Map(results
    .filter((r) => r && ['applied', 'conflict', 'rejected'].includes(r.result))
    .map((r) => [r.op_uid, r]));
  const remaining = queue.filter((op) => !finalByUid.has(op.op_uid));
  const settled = [...finalByUid.values()].filter((r) => r.result !== 'applied');
  return { queue: remaining, settled };
}

/** Conta uma tentativa que falhou (sem internet ou tempo esgotado) para calcular a espera. */
export function markAttempt(queue, opUids) {
  const uids = new Set(opUids);
  return queue.map((op) => (uids.has(op.op_uid) ? { ...op, attempts: (op.attempts ?? 0) + 1 } : op));
}

/** Espera antes da próxima tentativa, em ms, conforme as tentativas já feitas (1 → 5 s, 2 → 15 s, 3+ → 60 s). */
export function backoffMs(attempts) {
  if (!Number.isInteger(attempts) || attempts < 1) return 0;
  return RETRY_DELAYS_MS[Math.min(attempts - 1, RETRY_DELAYS_MS.length - 1)];
}

/** Quantas marcações ainda não chegaram ao computador (indicador de pendências). */
export function pendingCount(queue) {
  return queue.length;
}
