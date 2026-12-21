// Serviço de celulares (server/services/devices.js) em banco de memória: registro, lista, renomear, revogar.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createHash } from 'node:crypto';
import { openDb } from '../server/db.js';
import * as devices from '../server/services/devices.js';
import { AppError } from '../server/services/errors.js';

let db;

beforeEach(() => {
  db = openDb(':memory:');
});
afterEach(() => db.close());

// Devolve o erro lançado (ou undefined): deixa o teste conferir status e campos.
const errorOf = (fn) => { try { fn(); } catch (err) { return err; } return undefined; };

const setSync = (id, iso) => db.prepare('UPDATE devices SET last_sync_at = ? WHERE id = ?').run(iso, id);

describe('registro (POST /devices)', () => {
  it('devolve id, token (43 caracteres) e nome automático; grava só o hash do token', () => {
    const out = devices.registerDevice(db, { platform: 'android' });
    expect(out.name).toBe('Android');
    expect(out.device_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(out.device_token).toHaveLength(43);
    const row = db.prepare('SELECT token_hash, name FROM devices WHERE id = ?').get(out.device_id);
    expect(row.token_hash).toBe(createHash('sha256').update(out.device_token).digest('hex'));
    expect(JSON.stringify(row)).not.toContain(out.device_token);
  });

  it('o segundo Android ganha " 2"; iPhone tem a própria sequência', () => {
    expect(devices.registerDevice(db, { platform: 'android' }).name).toBe('Android');
    expect(devices.registerDevice(db, { platform: 'android' }).name).toBe('Android 2');
    expect(devices.registerDevice(db, { platform: 'iphone' }).name).toBe('iPhone');
  });

  it('platform fora de android/iphone: 422 com errors.platform', () => {
    expect(() => devices.registerDevice(db, { platform: 'windows' })).toThrow(AppError);
    const err = errorOf(() => devices.registerDevice(db, {}));
    expect(err.status).toBe(422);
    expect(err.extra.errors).toHaveProperty('platform');
  });
});

describe('lista (GET /devices)', () => {
  it('traz só os ativos com stale calculado (3 dias pelo último sincronismo ou registro)', () => {
    const now = new Date('2026-12-20T12:00:00.000Z');
    const fresh = devices.registerDevice(db, { platform: 'android' }).device_id;
    const old = devices.registerDevice(db, { platform: 'iphone' }).device_id;
    const gone = devices.registerDevice(db, { platform: 'android' }).device_id;
    db.prepare("UPDATE devices SET created_at = '2026-12-01T00:00:00.000Z' WHERE id = ?").run(old);
    setSync(fresh, '2026-12-20T09:00:00.000Z');
    setSync(old, '2026-12-10T00:00:00.000Z');
    devices.revokeDevice(db, gone);

    const list = devices.listDevices(db, now);
    expect(list.map((d) => d.id).sort()).toEqual([fresh, old].sort());
    expect(list.find((d) => d.id === fresh).stale).toBe(false);
    expect(list.find((d) => d.id === old).stale).toBe(true);
    expect(list[0]).not.toHaveProperty('token_hash');
  });

  it('celular que nunca sincronizou conta a partir do registro', () => {
    const id = devices.registerDevice(db, { platform: 'iphone' }).device_id;
    db.prepare("UPDATE devices SET created_at = '2026-12-10T00:00:00.000Z' WHERE id = ?").run(id);
    expect(devices.listDevices(db, new Date('2026-12-20T00:00:00.000Z'))[0].stale).toBe(true);
  });
});

describe('renomear (PATCH /devices/{id})', () => {
  it('tira os espaços das pontas e grava', () => {
    const { device_id } = devices.registerDevice(db, { platform: 'android' });
    const out = devices.renameDevice(db, device_id, { name: '  Celular da Rosa  ' });
    expect(out.name).toBe('Celular da Rosa');
    expect(db.prepare('SELECT name FROM devices WHERE id = ?').get(device_id).name).toBe('Celular da Rosa');
  });

  it('nome repetido de outro ativo: 422 com errors.name; o próprio nome não conta como repetido', () => {
    devices.registerDevice(db, { platform: 'android' });
    const { device_id } = devices.registerDevice(db, { platform: 'iphone' });
    expect(() => devices.renameDevice(db, device_id, { name: 'android' })).toThrow(/Revise/);
    expect(devices.renameDevice(db, device_id, { name: 'iPhone' }).name).toBe('iPhone');
  });

  it('nome longo ou vazio: 422', () => {
    const { device_id } = devices.registerDevice(db, { platform: 'android' });
    expect(() => devices.renameDevice(db, device_id, { name: 'x'.repeat(31) })).toThrow(AppError);
    expect(() => devices.renameDevice(db, device_id, { name: '' })).toThrow(AppError);
  });

  it('celular inexistente ou revogado: 404', () => {
    const { device_id } = devices.registerDevice(db, { platform: 'android' });
    devices.revokeDevice(db, device_id);
    expect(errorOf(() => devices.renameDevice(db, device_id, { name: 'Novo' }))?.status).toBe(404);
    expect(() => devices.renameDevice(db, 'nao-existe', { name: 'Novo' })).toThrow(AppError);
  });

  it('um revogado não segura o nome: outro celular pode usar', () => {
    const { device_id } = devices.registerDevice(db, { platform: 'android' });
    devices.revokeDevice(db, device_id);
    const other = devices.registerDevice(db, { platform: 'iphone' }).device_id;
    expect(devices.renameDevice(db, other, { name: 'Android' }).name).toBe('Android');
  });
});

describe('revogar (DELETE /devices/{id})', () => {
  it('preenche revoked_at (linha não some), tira da lista e resolve o aviso de 3 dias', () => {
    const { device_id } = devices.registerDevice(db, { platform: 'android' });
    db.prepare(`INSERT INTO notifications (kind, ref_type, ref_id, title, requires_action)
      VALUES ('device_stale', 'device', ?, 'O celular Android não sincroniza há 3 dias', 1)`).run(device_id);
    devices.revokeDevice(db, device_id);
    const row = db.prepare('SELECT revoked_at FROM devices WHERE id = ?').get(device_id);
    expect(row.revoked_at).toMatch(/^\d{4}-/);
    expect(devices.listDevices(db)).toEqual([]);
    const note = db.prepare("SELECT resolved_at FROM notifications WHERE ref_id = ?").get(device_id);
    expect(note.resolved_at).not.toBeNull();
  });

  it('revogar de novo ou um inexistente: 404', () => {
    const { device_id } = devices.registerDevice(db, { platform: 'android' });
    devices.revokeDevice(db, device_id);
    expect(() => devices.revokeDevice(db, device_id)).toThrow(AppError);
    expect(() => devices.revokeDevice(db, 'nao-existe')).toThrow(AppError);
  });
});

describe('título do aviso de 3 dias acompanha o nome (ADR-0011 §2)', () => {
  it('renomear reescreve só o aviso aberto desse celular, na mesma transação', () => {
    const { device_id } = devices.registerDevice(db, { platform: 'android' });
    const other = devices.registerDevice(db, { platform: 'iphone' }).device_id;
    const insert = db.prepare(`INSERT INTO notifications (kind, ref_type, ref_id, title, requires_action, resolved_at)
      VALUES ('device_stale', 'device', ?, ?, 1, ?)`);
    insert.run(device_id, 'O celular Android não sincroniza há 3 dias', null);
    insert.run(other, 'O celular iPhone não sincroniza há 3 dias', null);
    insert.run(device_id, 'Antigo', '2026-12-01T00:00:00.000Z');
    devices.renameDevice(db, device_id, { name: 'Celular da Rosa' });
    const titles = db.prepare("SELECT ref_id, title FROM notifications WHERE kind = 'device_stale' ORDER BY id").all();
    expect(titles[0].title).toBe('O celular Celular da Rosa não sincroniza há 3 dias');
    expect(titles[1].title).toBe('O celular iPhone não sincroniza há 3 dias');
    expect(titles[2].title).toBe('Antigo');
  });

  it('nome inválido não muda nem o celular nem o aviso (transação desfeita)', () => {
    const { device_id } = devices.registerDevice(db, { platform: 'android' });
    db.prepare(`INSERT INTO notifications (kind, ref_type, ref_id, title, requires_action)
      VALUES ('device_stale', 'device', ?, 'O celular Android não sincroniza há 3 dias', 1)`).run(device_id);
    expect(errorOf(() => devices.renameDevice(db, device_id, { name: '' }))).toBeDefined();
    expect(db.prepare('SELECT name FROM devices WHERE id = ?').get(device_id).name).toBe('Android');
    expect(db.prepare('SELECT title FROM notifications WHERE ref_id = ?').get(device_id).title).toBe('O celular Android não sincroniza há 3 dias');
  });
});
