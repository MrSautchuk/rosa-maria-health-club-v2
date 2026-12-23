// Job do aviso de 3 dias sem sincronizar (ADR-0011 §3, CA-17.4): cria, não duplica, resolve e respeita o relógio.
// Banco em memória; o relógio entra por parâmetro (nada de esperar 72 h de verdade).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import * as devices from '../server/services/devices.js';
import { listNotifications } from '../server/services/notifications.js';
import { checkStaleDevices, startDeviceStaleJob } from '../server/jobs/device-stale-check.js';
import { staleTitle } from '../shared/domain/device-staleness.js';

const HOUR = 60 * 60 * 1000;
// Relógio de partida: a resolução grava o instante real (nowIso), então o T0 acompanha o relógio de verdade.
const T0 = Date.now();
const at = (ms) => new Date(ms).toISOString();

let db;

beforeEach(() => {
  db = openDb(':memory:');
});
afterEach(() => db.close());

// Cadastra um celular e fixa o instante do cadastro e (opcional) da última sincronização.
function device(platform, { createdMs = T0 - 200 * HOUR, syncMs = null } = {}) {
  const { device_id: id, name } = devices.registerDevice(db, { platform });
  db.prepare('UPDATE devices SET created_at = ?, last_sync_at = ? WHERE id = ?')
    .run(at(createdMs), syncMs === null ? null : at(syncMs), id);
  return { id, name };
}

const staleRows = () => db.prepare(`SELECT * FROM notifications WHERE kind = 'device_stale' ORDER BY id`).all();
const openStale = () => staleRows().filter((row) => row.resolved_at === null && row.dismissed_at === null);

describe('limite de 72 h', () => {
  it('71 h sem sincronizar não cria aviso', () => {
    device('android', { syncMs: T0 - 71 * HOUR });
    expect(checkStaleDevices(db, { now: T0 })).toEqual({ created: 0, resolved: 0 });
    expect(staleRows()).toHaveLength(0);
  });

  it('73 h sem sincronizar cria o aviso com o contrato certo', () => {
    const phone = device('android', { syncMs: T0 - 73 * HOUR });
    expect(checkStaleDevices(db, { now: T0 })).toEqual({ created: 1, resolved: 0 });
    const [row] = staleRows();
    expect(row.ref_type).toBe('device');
    expect(row.ref_id).toBe(phone.id);
    expect(row.requires_action).toBe(1);
    expect(row.title).toBe(staleTitle(phone.name));
    const [item] = listNotifications(db).items;
    expect(item.target_route).toBe(`/configuracoes/celular?celular=${phone.id}`);
  });

  it('exatamente 72 h cria o aviso (limite inclusivo)', () => {
    device('iphone', { syncMs: T0 - 72 * HOUR });
    expect(checkStaleDevices(db, { now: T0 }).created).toBe(1);
  });

  it('celular que nunca sincronizou e foi cadastrado há menos de 72 h não é avisado', () => {
    device('android', { createdMs: T0 - 10 * HOUR, syncMs: null });
    expect(checkStaleDevices(db, { now: T0 }).created).toBe(0);
  });

  it('celular que nunca sincronizou e foi cadastrado há 73 h é avisado (conta a partir do cadastro)', () => {
    const phone = device('iphone', { createdMs: T0 - 73 * HOUR, syncMs: null });
    expect(checkStaleDevices(db, { now: T0 }).created).toBe(1);
    expect(staleRows()[0].ref_id).toBe(phone.id);
    expect(listNotifications(db).items[0].body).toContain('Nunca sincronizou');
  });

  it('sincronização recente vale mesmo com cadastro antigo (usa a última sincronização)', () => {
    device('android', { createdMs: T0 - 300 * HOUR, syncMs: T0 - 1 * HOUR });
    expect(checkStaleDevices(db, { now: T0 }).created).toBe(0);
  });
});

describe('não duplicar', () => {
  it('rodar de novo com o aviso aberto não cria outro', () => {
    device('android', { syncMs: T0 - 80 * HOUR });
    checkStaleDevices(db, { now: T0 });
    expect(checkStaleDevices(db, { now: T0 + HOUR })).toEqual({ created: 0, resolved: 0 });
    expect(openStale()).toHaveLength(1);
  });

  it('vários celulares: cada um recebe um aviso, só os parados', () => {
    const parado = device('android', { syncMs: T0 - 100 * HOUR });
    device('iphone', { syncMs: T0 - 2 * HOUR });
    const outro = device('android', { syncMs: T0 - 90 * HOUR });
    expect(checkStaleDevices(db, { now: T0 }).created).toBe(2);
    expect(openStale().map((row) => row.ref_id).sort()).toEqual([parado.id, outro.id].sort());
  });
});

describe('volta a sincronizar e revogação', () => {
  it('celular que volta a sincronizar tem o aviso resolvido na próxima conferência', () => {
    const phone = device('android', { syncMs: T0 - 80 * HOUR });
    checkStaleDevices(db, { now: T0 });
    db.prepare('UPDATE devices SET last_sync_at = ? WHERE id = ?').run(at(T0 + HOUR), phone.id);
    expect(checkStaleDevices(db, { now: T0 + 2 * HOUR }).resolved).toBe(1);
    expect(openStale()).toHaveLength(0);
    expect(staleRows()[0].resolved_at).not.toBeNull();
  });

  it('revogar o celular resolve o aviso dele (pelo serviço de celulares)', () => {
    const phone = device('android', { syncMs: T0 - 80 * HOUR });
    checkStaleDevices(db, { now: T0 });
    devices.revokeDevice(db, phone.id);
    expect(checkStaleDevices(db, { now: T0 + HOUR }).created).toBe(0);
    expect(openStale()).toHaveLength(0);
  });

  it('celular revogado parado não recebe aviso novo', () => {
    const phone = device('iphone', { syncMs: T0 - 300 * HOUR });
    db.prepare('UPDATE devices SET revoked_at = ? WHERE id = ?').run(at(T0 - HOUR), phone.id);
    expect(checkStaleDevices(db, { now: T0 }).created).toBe(0);
    expect(staleRows()).toHaveLength(0);
  });

  it('aviso aberto de celular revogado fora do serviço é resolvido pela conferência', () => {
    const phone = device('android', { syncMs: T0 - 80 * HOUR });
    checkStaleDevices(db, { now: T0 });
    db.prepare('UPDATE devices SET revoked_at = ? WHERE id = ?').run(at(T0), phone.id);
    expect(checkStaleDevices(db, { now: T0 + HOUR }).resolved).toBe(1);
    expect(openStale()).toHaveLength(0);
  });
});

describe('já tratado para a mesma parada', () => {
  it('aviso resolvido depois das 72 h desta parada não é recriado para ela', () => {
    const phone = device('android', { syncMs: T0 - 80 * HOUR });
    db.prepare(`INSERT INTO notifications (kind, ref_type, ref_id, title, requires_action, resolved_at)
      VALUES ('device_stale', 'device', ?, 'antigo', 1, ?)`).run(phone.id, at(T0 - HOUR));
    expect(checkStaleDevices(db, { now: T0 }).created).toBe(0);
    expect(openStale()).toHaveLength(0);
  });

  it('nova parada depois de nova sincronização gera aviso novo', () => {
    const phone = device('android', { syncMs: T0 - 80 * HOUR });
    checkStaleDevices(db, { now: T0 });
    db.prepare('UPDATE devices SET last_sync_at = ? WHERE id = ?').run(at(T0), phone.id);
    checkStaleDevices(db, { now: T0 + HOUR });
    expect(checkStaleDevices(db, { now: T0 + 80 * HOUR }).created).toBe(1);
    expect(staleRows()).toHaveLength(2);
    expect(openStale()).toHaveLength(1);
  });
});

describe('relógio injetado e agendamento', () => {
  it('o mesmo banco: às 71 h não avisa, às 73 h avisa', () => {
    const phone = device('android', { syncMs: T0 });
    expect(checkStaleDevices(db, { now: T0 + 71 * HOUR }).created).toBe(0);
    expect(checkStaleDevices(db, { now: T0 + 73 * HOUR }).created).toBe(1);
    expect(staleRows()[0].ref_id).toBe(phone.id);
  });

  it('aceita o relógio como Date e como texto ISO', () => {
    device('iphone', { syncMs: T0 - 80 * HOUR });
    expect(checkStaleDevices(db, { now: new Date(T0) }).created).toBe(1);
    db.prepare("DELETE FROM notifications").run();
    expect(checkStaleDevices(db, { now: at(T0) }).created).toBe(1);
  });

  it('startDeviceStaleJob confere ao ligar, com relógio injetado, e para quando pedido', () => {
    device('android', { syncMs: T0 - 80 * HOUR });
    const job = startDeviceStaleJob(db, { intervalMs: 24 * HOUR, now: () => new Date(T0) });
    try {
      expect(openStale()).toHaveLength(1);
    } finally {
      job.stop();
    }
    job.tick();
    expect(openStale()).toHaveLength(1);
  });
});
