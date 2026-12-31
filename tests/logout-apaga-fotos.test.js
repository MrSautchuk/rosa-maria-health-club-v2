// Sair apaga a cópia, o cache da API e o cache de fotos (M7); a revogação segue como antes.
import { describe, it, expect } from 'vitest';
import { logoutWipePlan, wipePlan, applyWipe, API_CACHE, CACHE_FOTOS, META_KEY } from '../src/lib/local-copy.js';
import { OUTBOX_KEY } from '../src/lib/sync-outbox.js';
import { DEVICE_KEY } from '../src/lib/device-token.js';

describe('logoutWipePlan', () => {
  it('apaga o cache da API e o cache de fotos', () => {
    const plan = logoutWipePlan();
    expect(plan.cacheNames).toEqual([API_CACHE, CACHE_FOTOS]);
    expect(CACHE_FOTOS).toBe('fotos');
  });

  it('mantém a fila e o aparelho (identidade do envio)', () => {
    const plan = logoutWipePlan();
    expect(plan.storageKeys).toEqual([META_KEY]);
    expect(plan.storageKeys).not.toContain(OUTBOX_KEY);
    expect(plan.storageKeys).not.toContain(DEVICE_KEY);
  });

  it('não altera o plano da revogação', () => {
    expect(wipePlan('revoked').cacheNames).toEqual([API_CACHE]);
  });

  it('applyWipe com efeitos falsos apaga os dois caches', async () => {
    const apagados = [];
    const cacheStore = { delete: async (nome) => { apagados.push(nome); return true; } };
    await applyWipe(logoutWipePlan(), { removeItem: () => {} }, cacheStore);
    expect(apagados).toEqual([API_CACHE, CACHE_FOTOS]);
  });
});
