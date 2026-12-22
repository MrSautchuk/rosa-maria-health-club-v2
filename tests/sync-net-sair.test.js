// Celular (21/12/2026): NET-102 (2 min sem alcançar o sistema), envio ao tocar em Sair, indicador de envio,
// diálogo de pendências do Sair e texto de sessão vencida com marcações pendentes. Funções puras e efeitos falsos.
import { describe, it, expect } from 'vitest';
import {
  NET102_AFTER_MS, nextUnreachableSince, net102Due, flushOutbox, createSyncLoop,
} from '../src/lib/sync-loop.js';
import { badgeText, getSyncStatus, DONE_FLASH_MS } from '../src/lib/sync-status.js';
import { logoutAction, pendingLogoutText } from '../src/lib/local-copy.js';
import { sessionExpiredNotice, SESSION_EXPIRED_TEXT, SESSION_PENDING_TEXT } from '../src/lib/session.js';
import { DEVICE_KEY } from '../src/lib/device-token.js';
import { OUTBOX_KEY } from '../src/lib/sync-outbox.js';
import { makeOp } from '../src/lib/sync-queue.js';

const UID = '44444444-4444-4444-8444-444444444444';
const UID2 = '55555555-5555-4555-8555-555555555555';
const DEVICE = { device_id: 'dev-1', device_token: 'tok-1', name: 'Android' };

function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => { data.set(k, String(v)); },
    removeItem: (k) => { data.delete(k); },
  };
}

const json = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => body });
const queueWith = (...uids) => JSON.stringify(uids.map((u) => makeOp('exercise_mark.undo', { mark_uid: u }, { uid: u })));

describe('NET-102 (CA-16.4): regras puras', () => {
  it('o aviso fica devido só depois de 2 minutos seguidos sem alcançar o servidor', () => {
    expect(NET102_AFTER_MS).toBe(120000);
    expect(net102Due(null, 999999)).toBe(false);
    expect(net102Due(0, NET102_AFTER_MS - 1)).toBe(false);
    expect(net102Due(0, NET102_AFTER_MS)).toBe(true);
  });

  it('a sequência começa na primeira falha e some ao alcançar o servidor de novo', () => {
    expect(nextUnreachableSince(null, false, 1000)).toBe(1000);
    expect(nextUnreachableSince(1000, false, 5000)).toBe(1000);
    expect(nextUnreachableSince(1000, true, 5000)).toBeNull();
    expect(nextUnreachableSince(null, true, 5000)).toBeNull();
  });
});

describe('NET-102 pelo laço (rede e 5xx contam; 4xx e 401 não)', () => {
  it('erro de rede marca a sequência; sucesso a limpa', async () => {
    const storage = memoryStorage({ [DEVICE_KEY]: JSON.stringify(DEVICE), [OUTBOX_KEY]: queueWith(UID) });
    let clock = 0;
    let fail = true;
    const fetchImpl = async () => {
      if (fail) throw new TypeError('offline');
      return json(200, { results: [{ op_uid: UID, result: 'applied' }] });
    };
    const loop = createSyncLoop({ storage, fetchImpl, now: () => clock, isOnline: () => true, target: null, doc: null });
    await loop.kick();
    expect(getSyncStatus().unreachableSince).toBe(0);

    // Depois da espera de 5 s, a rede volta: a sequência acaba.
    fail = false;
    clock = 200000;
    await loop.kick();
    expect(getSyncStatus().unreachableSince).toBeNull();
  });

  it('5xx conta como sem alcançar; 400 conta como alcançado', async () => {
    const storage = memoryStorage({ [DEVICE_KEY]: JSON.stringify(DEVICE), [OUTBOX_KEY]: queueWith(UID) });
    const loop = createSyncLoop({ storage, fetchImpl: async () => json(503, {}), now: () => 10, isOnline: () => true, target: null, doc: null });
    await loop.kick();
    expect(getSyncStatus().unreachableSince).toBe(10);

    const loop400 = createSyncLoop({ storage, fetchImpl: async () => json(400, {}), now: () => 500000, isOnline: () => true, target: null, doc: null });
    await loop400.kick();
    expect(getSyncStatus().unreachableSince).toBeNull();
  });
});

describe('envio ao tocar em Sair (flushOutbox)', () => {
  it('fila vazia não chama a rede', async () => {
    let called = false;
    const r = await flushOutbox({ storage: memoryStorage(), fetchImpl: async () => { called = true; return json(200, {}); }, device: DEVICE, target: null });
    expect(r).toEqual({ remaining: 0, ok: true, revoked: false });
    expect(called).toBe(false);
  });

  it('envia tudo e esvazia a fila quando o servidor aceita', async () => {
    const storage = memoryStorage({ [OUTBOX_KEY]: queueWith(UID, UID2) });
    const r = await flushOutbox({
      storage,
      fetchImpl: async () => json(200, { results: [{ op_uid: UID, result: 'applied' }, { op_uid: UID2, result: 'applied' }] }),
      device: DEVICE,
      target: null,
    });
    expect(r.ok).toBe(true);
    expect(r.remaining).toBe(0);
    expect(JSON.parse(storage.getItem(OUTBOX_KEY))).toEqual([]);
  });

  it('sem internet: a fila fica intacta (o Sair não a apaga)', async () => {
    const storage = memoryStorage({ [OUTBOX_KEY]: queueWith(UID) });
    const r = await flushOutbox({ storage, fetchImpl: async () => { throw new TypeError('offline'); }, device: DEVICE, target: null });
    expect(r).toMatchObject({ ok: false, remaining: 1, revoked: false, reason: 'offline' });
    expect(JSON.parse(storage.getItem(OUTBOX_KEY))).toHaveLength(1);
  });

  it('401 do servidor: aparelho revogado, sem enviar mais nada', async () => {
    const storage = memoryStorage({ [OUTBOX_KEY]: queueWith(UID) });
    const r = await flushOutbox({ storage, fetchImpl: async () => json(401, {}), device: DEVICE, target: null });
    expect(r).toMatchObject({ ok: false, revoked: true, remaining: 1 });
  });

  it('servidor que não tira a operação da fila não faz laço infinito', async () => {
    const storage = memoryStorage({ [OUTBOX_KEY]: queueWith(UID) });
    let calls = 0;
    const r = await flushOutbox({ storage, fetchImpl: async () => { calls += 1; return json(200, { results: [] }); }, device: DEVICE, target: null });
    expect(r).toMatchObject({ ok: false, reason: 'stuck', remaining: 1 });
    expect(calls).toBe(1);
  });

  it('tempo esgotado: para com a fila intacta', async () => {
    const storage = memoryStorage({ [OUTBOX_KEY]: queueWith(UID) });
    let calls = 0;
    const r = await flushOutbox({ storage, fetchImpl: async () => { calls += 1; return json(200, {}); }, device: DEVICE, timeoutMs: 0, target: null });
    expect(r).toMatchObject({ ok: false, reason: 'timeout', remaining: 1 });
    expect(calls).toBe(0);
  });

  it('sem aparelho não tenta enviar', async () => {
    const storage = memoryStorage({ [OUTBOX_KEY]: queueWith(UID) });
    const r = await flushOutbox({ storage, fetchImpl: async () => json(200, {}), device: null, target: null });
    expect(r).toMatchObject({ ok: false, reason: 'no-device', remaining: 1 });
  });
});

describe('Sair: decisão e texto do diálogo', () => {
  it('sai direto sem pendências ou após envio completo; pergunta se sobrou marcação', () => {
    expect(logoutAction({ remaining: 0 })).toBe('leave');
    expect(logoutAction({ remaining: 2 })).toBe('ask');
    expect(logoutAction({ remaining: 2, revoked: true })).toBe('leave');
  });

  it('texto do diálogo no singular e no plural, com a garantia de que ficam guardadas', () => {
    expect(pendingLogoutText(1)).toBe('Há 1 marcação não enviada. Elas ficam guardadas neste celular e seguem quando você voltar a ter internet. Sair mesmo assim?');
    expect(pendingLogoutText(3)).toBe('Há 3 marcações não enviadas. Elas ficam guardadas neste celular e seguem quando você voltar a ter internet. Sair mesmo assim?');
  });
});

describe('indicador de envio (badgeText)', () => {
  it('enviando tem prioridade; depois a contagem; depois "Tudo enviado ✓" logo após esvaziar', () => {
    expect(badgeText({ sending: true, count: 5, justEmptied: false })).toBe('Enviando…');
    expect(badgeText({ sending: false, count: 1, justEmptied: false })).toBe('1 marcação pendente');
    expect(badgeText({ sending: false, count: 4, justEmptied: false })).toBe('4 marcações pendentes');
    expect(badgeText({ sending: false, count: 0, justEmptied: true })).toBe('Tudo enviado ✓');
    expect(badgeText({ sending: false, count: 0, justEmptied: false })).toBeNull();
    expect(DONE_FLASH_MS).toBeGreaterThan(0);
  });
});

describe('sessão vencida com marcações pendentes', () => {
  it('sem pendências, só o texto base; com pendências, acrescenta que continuam guardadas', () => {
    expect(sessionExpiredNotice(0)).toBe(SESSION_EXPIRED_TEXT);
    expect(sessionExpiredNotice(2)).toBe(`${SESSION_EXPIRED_TEXT} ${SESSION_PENDING_TEXT}`);
    expect(sessionExpiredNotice(2)).toBe('Seu acesso venceu. Entre de novo para continuar. Suas marcações não enviadas continuam guardadas.');
  });
});
