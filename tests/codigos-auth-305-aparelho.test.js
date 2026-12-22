// Código AUTH-305 (celular revogado): o servidor devolve 401 com este código; o app mostra o texto do catálogo.
// SYNC-302 continua para token ausente ou errado (sync-api.test.js). Testes novos, card #26.
import { describe, it, expect } from 'vitest';
import { openDb } from '../server/db.js';
import { registerDevice, revokeDevice } from '../server/services/devices.js';
import { requireDevice } from '../server/middleware/require-device.js';
import { createSyncLoop, revokedCodeOf } from '../src/lib/sync-loop.js';
import { DEVICE_KEY } from '../src/lib/device-token.js';
import { OUTBOX_KEY } from '../src/lib/sync-outbox.js';
import { makeOp } from '../src/lib/sync-queue.js';
import { revokedMessage, revokedNotice } from '../src/lib/local-copy.js';

const json = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => body });

function memoryStorage(initial = {}) {
  const data = { ...initial };
  return {
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
    removeItem: (k) => { delete data[k]; },
  };
}

// Roda o middleware como o Express faria: devolve o status e o código do erro, ou passa.
function callDevice(db, authorization) {
  const req = { headers: authorization === undefined ? {} : { authorization } };
  try {
    requireDevice(db)(req, {}, () => {});
    return { passed: true, status: 200, code: null, req };
  } catch (err) {
    return { passed: false, status: err.status, code: err.code, message: err.message };
  }
}

describe('servidor: aparelho revogado responde AUTH-305', () => {
  it('token de aparelho revogado: 401 com AUTH-305 e o texto do catálogo', () => {
    const db = openDb(':memory:');
    const dev = registerDevice(db, { platform: 'android' });
    revokeDevice(db, dev.device_id);
    const out = callDevice(db, `Bearer ${dev.device_token}`);
    expect(out.passed).toBe(false);
    expect(out.status).toBe(401);
    expect(out.code).toBe('AUTH-305');
    expect(out.message).toBe('Este celular foi desconectado do sistema.');
  });

  it('aparelho ativo continua passando e recebe req.device', () => {
    const db = openDb(':memory:');
    const dev = registerDevice(db, { platform: 'iphone' });
    const out = callDevice(db, `Bearer ${dev.device_token}`);
    expect(out.passed).toBe(true);
    expect(out.req.device.id).toBe(dev.device_id);
  });

  it('sem token ou com token que não existe continua SYNC-302', () => {
    const db = openDb(':memory:');
    expect(callDevice(db, undefined).code).toBe('SYNC-302');
    expect(callDevice(db, 'Bearer nao-existe').code).toBe('SYNC-302');
  });
});

describe('app: revogação com código AUTH-305', () => {
  const DEVICE = { device_id: 'dev-1', device_token: 'tok-1', name: 'Android' };

  it('revokedCodeOf lê o código do corpo e tolera corpo inválido', async () => {
    expect(await revokedCodeOf({ json: async () => ({ code: 'AUTH-305' }) })).toBe('AUTH-305');
    expect(await revokedCodeOf({ json: async () => { throw new Error('não é JSON'); } })).toBeNull();
    expect(await revokedCodeOf({ json: async () => null })).toBeNull();
  });

  it('o laço passa o código AUTH-305 e o número de marcações descartadas ao aviso', async () => {
    const storage = memoryStorage({
      [DEVICE_KEY]: JSON.stringify(DEVICE),
      [OUTBOX_KEY]: JSON.stringify([makeOp('exercise_mark.undo', { mark_uid: 'm-1' }, { uid: 'op-1' })]),
    });
    let seen = null;
    const loop = createSyncLoop({
      storage,
      fetchImpl: async () => json(401, { code: 'AUTH-305' }),
      isOnline: () => true,
      target: null,
      doc: null,
      estimate: async () => undefined,
      onRevoked: (info) => { seen = info; },
    });
    await loop.kick();
    expect(seen).toEqual({ discarded: 1, code: 'AUTH-305' });
    expect(storage.getItem(DEVICE_KEY)).toBeNull();
  });

  it('texto do AUTH-305: catálogo, com as marcações descartadas e a instrução', () => {
    expect(revokedMessage({ discarded: 0, code: 'AUTH-305' }))
      .toBe('Este celular foi desconectado do sistema. Entre de novo com seu usuário e senha. Se continuar, avise o Allan.');
    expect(revokedMessage({ discarded: 1, code: 'AUTH-305' }))
      .toBe('Este celular foi desconectado do sistema. 1 marcação não enviada foi descartada. Entre de novo com seu usuário e senha. Se continuar, avise o Allan.');
    expect(revokedMessage({ discarded: 3, code: 'AUTH-305' })).toContain('3 marcações não enviadas foram descartadas.');
  });

  it('sem AUTH-305 (ou outro código), segue o texto antigo de revogação', () => {
    expect(revokedMessage({ discarded: 2, code: 'SYNC-302' })).toBe(revokedNotice(2));
    expect(revokedMessage({ discarded: 0 })).toBe(revokedNotice(0));
  });
});
