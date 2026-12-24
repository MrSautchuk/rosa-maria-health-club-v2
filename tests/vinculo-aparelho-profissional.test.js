// Vínculo aparelho-profissional (24/12/2026): o celular fica com quem o registrou ou entrou nele por último.
// Lista para o monitoramento e para Configurações: só nome e papel do profissional (nunca senha, token ou CPF).
import http from 'node:http';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';
import * as devices from '../server/services/devices.js';
import { monitorDevices } from '../server/services/admin-monitor.js';

const PASSWORD = 'cafe-da-manha-2026';
const NOW = new Date('2026-12-24T12:00:00.000Z');

let db;
let server;
let base;

const vinculoDo = (deviceId) => db.prepare('SELECT user_id FROM devices WHERE id = ?').get(deviceId).user_id;

async function postJson(routePath, body, cookie) {
  return fetch(`${base}/api${routePath}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  });
}

beforeEach(async () => {
  db = openDb(':memory:');
  auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa Maria' });
  auth.createUser(db, { username: 'nut', password: PASSWORD, name: 'Ana Nutri', roleCode: 'nutritionist' });
  server = http.createServer(createApp(db));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

describe('gravação do vínculo (funções do serviço)', () => {
  it('registro com usuário já deixa o celular com esse profissional; sem usuário, sem vínculo', () => {
    const rosa = db.prepare("SELECT id FROM users WHERE username = 'rosa'").get().id;
    const comRosa = devices.registerDevice(db, { platform: 'android' }, rosa).device_id;
    const semDono = devices.registerDevice(db, { platform: 'iphone' }).device_id;
    expect(vinculoDo(comRosa)).toBe(rosa);
    expect(vinculoDo(semDono)).toBeNull();
  });

  it('quem entra por último vence; token desconhecido não vincula nada', () => {
    const rosa = db.prepare("SELECT id FROM users WHERE username = 'rosa'").get().id;
    const nut = db.prepare("SELECT id FROM users WHERE username = 'nut'").get().id;
    const { device_id: id, device_token: token } = devices.registerDevice(db, { platform: 'android' }, rosa);
    expect(devices.vincularAparelhoPeloToken(db, token, nut)).toBe(true);
    expect(vinculoDo(id)).toBe(nut);
    expect(devices.vincularAparelhoPeloToken(db, 'token-que-nao-existe', rosa)).toBe(false);
    expect(devices.vincularAparelhoPeloToken(db, undefined, rosa)).toBe(false);
    expect(vinculoDo(id)).toBe(nut);
  });

  it('celular revogado não ganha vínculo novo', () => {
    const rosa = db.prepare("SELECT id FROM users WHERE username = 'rosa'").get().id;
    const { device_id: id, device_token: token } = devices.registerDevice(db, { platform: 'android' });
    devices.revokeDevice(db, id);
    expect(devices.vincularAparelhoPeloToken(db, token, rosa)).toBe(false);
    expect(vinculoDo(id)).toBeNull();
  });

  it('apagar o profissional solta o celular (ON DELETE SET NULL), sem apagar o celular', () => {
    const rosa = db.prepare("SELECT id FROM users WHERE username = 'rosa'").get().id;
    const { device_id: id } = devices.registerDevice(db, { platform: 'android' }, rosa);
    db.prepare('DELETE FROM users WHERE id = ?').run(rosa);
    expect(vinculoDo(id)).toBeNull();
    expect(devices.listDevices(db).map((d) => d.id)).toEqual([id]);
  });
});

describe('o que a lista mostra', () => {
  it('professional traz só nome e papel; o papel vem de role_code', () => {
    const nut = db.prepare("SELECT id FROM users WHERE username = 'nut'").get().id;
    devices.registerDevice(db, { platform: 'android' }, nut);
    devices.registerDevice(db, { platform: 'iphone' });
    const [comDono, semDono] = devices.listDevices(db, NOW);
    expect(comDono.professional).toEqual({ name: 'Ana Nutri', role: 'Nutricionista' });
    expect(semDono.professional).toBeNull();
    expect(JSON.stringify(devices.listDevices(db, NOW))).not.toMatch(/password|token|cpf|hash/i);
  });

  it('o monitoramento (Ver aparelhos) traz o mesmo nome e papel, ou nulo', () => {
    const rosa = db.prepare("SELECT id FROM users WHERE username = 'rosa'").get().id;
    devices.registerDevice(db, { platform: 'android' }, rosa);
    devices.registerDevice(db, { platform: 'iphone' });
    const { items } = monitorDevices(db, NOW);
    expect(items).toHaveLength(2);
    expect(items.filter((i) => i.professional !== null).map((i) => i.professional)).toEqual([{ name: 'Rosa Maria', role: 'Personal' }]);
    expect(items.filter((i) => i.professional === null)).toHaveLength(1);
  });

  it('renomear o celular mantém o profissional na resposta', () => {
    const rosa = db.prepare("SELECT id FROM users WHERE username = 'rosa'").get().id;
    const { device_id: id } = devices.registerDevice(db, { platform: 'android' }, rosa);
    const out = devices.renameDevice(db, id, { name: 'Celular da Rosa' }, NOW);
    expect(out.professional).toEqual({ name: 'Rosa Maria', role: 'Personal' });
  });
});

describe('rotas que gravam o vínculo', () => {
  it('login que traz o device_token do celular vincula o aparelho a quem entrou', async () => {
    const rosa = db.prepare("SELECT id FROM users WHERE username = 'rosa'").get().id;
    const { device_id: id, device_token: token } = devices.registerDevice(db, { platform: 'android' }, rosa);
    const res = await postJson('/auth/login', { username: 'nut', password: PASSWORD, device_token: token });
    expect(res.status).toBe(200);
    const nut = db.prepare("SELECT id FROM users WHERE username = 'nut'").get().id;
    expect(vinculoDo(id)).toBe(nut);
  });

  it('login sem device_token (computador) não mexe no vínculo', async () => {
    const rosa = db.prepare("SELECT id FROM users WHERE username = 'rosa'").get().id;
    const { device_id: id } = devices.registerDevice(db, { platform: 'android' }, rosa);
    const res = await postJson('/auth/login', { username: 'nut', password: PASSWORD });
    expect(res.status).toBe(200);
    expect(vinculoDo(id)).toBe(rosa);
  });

  it('POST /devices com sessão grava quem registrou o celular', async () => {
    const login = await postJson('/auth/login', { username: 'rosa', password: PASSWORD });
    const cookie = login.headers.get('set-cookie').split(';')[0];
    const res = await postJson('/devices', { platform: 'iphone' }, cookie);
    expect(res.status).toBe(201);
    const { device_id: id } = await res.json();
    const rosa = db.prepare("SELECT id FROM users WHERE username = 'rosa'").get().id;
    expect(vinculoDo(id)).toBe(rosa);
  });
});
