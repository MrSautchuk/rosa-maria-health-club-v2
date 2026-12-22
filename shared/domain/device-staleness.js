// Aviso de 3 dias sem sincronizar (ADR-0011 §3, CA-17.4). Função pura: o servidor (campo stale da API)
// e a tela usam a mesma regra. A referência é COALESCE(last_sync_at, created_at): um celular que nunca
// sincronizou conta a partir do registro.
export const STALE_AFTER_HOURS = 72;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

// Aceita Date, número (ms) ou texto ISO. Devolve NaN se não for uma data.
const toMs = (value) => {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  return Date.parse(String(value ?? ''));
};

/**
 * Passou das 72 h sem sincronizar?
 * @param {string|Date|number|null} reference último sincronismo (ou registro, se nunca sincronizou)
 * @param {string|Date|number} [now] agora (padrão: agora)
 * @returns {boolean}
 */
export function isStale(reference, now = Date.now()) {
  const ref = toMs(reference);
  const current = toMs(now);
  if (!Number.isFinite(ref) || !Number.isFinite(current)) return false;
  return current - ref >= STALE_AFTER_HOURS * HOUR_MS;
}

/**
 * Dias inteiros desde a referência (para "Não envia há {n} dias", T-12.27). 0 se a data não é válida.
 * @returns {number}
 */
export function daysSince(reference, now = Date.now()) {
  const ref = toMs(reference);
  const current = toMs(now);
  if (!Number.isFinite(ref) || !Number.isFinite(current)) return 0;
  return Math.max(0, Math.floor((current - ref) / DAY_MS));
}

/** Título do aviso device_stale (T-07.11). Fica aqui para o job e o renomear usarem o mesmo texto. */
export function staleTitle(name) {
  return `O celular ${name} não sincroniza há 3 dias`;
}
