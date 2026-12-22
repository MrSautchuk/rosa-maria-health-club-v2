// Gera o uid de cada marcação feita no celular ou no computador (ADR-0008: idempotente pelo uid).

/**
 * UUID v4. randomUUID só existe em contexto seguro (HTTPS ou localhost); pelo IP do estúdio o
 * navegador não tem, então montamos o UUID com getRandomValues, que funciona em qualquer contexto.
 */
export function newUid() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
