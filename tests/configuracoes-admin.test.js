// Configurações do superuser (Administração > Configurações): acesso por papel (403 para os demais),
// validação sem gravar nada, persistência, trilha sem valores, limite do alerta de disco, retenção da trilha
// e dos erros, e sessões/celulares da própria conta. Banco em memória; servidor em porta livre.
import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';
import * as devices from '../server/services/devices.js';
import { health } from '../server/services/admin-health.js';
import { purgeExpiredLogs, saveAdminSettings, readAdminSettings } from '../server/services/admin-settings.js';
import { backupTime } from '../server/services/backup/index.js';

const PASSWORD = 'cafe-da-manha-2026';
const DAY = 24 * 60 * 60 * 1000;
let db;
let server;
let base;
const cookies = {};
const tokens = {};
const ids = {};
const ACTOR = { id: 0, username: 'teste', role_code: 'superuser', ip: '127.0.0.1' };

async function call(role, method, routePath, body) {
  const headers = { Cookie: cookies[role] };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(`${base}/api${routePath}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

beforeAll(async () => {
  db = openDb(':memory:');
  ids.rosa = auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa Maria' }).id;
  ids.nut = auth.createUser(db, { username: 'nut', password: PASSWORD, name: 'Nutri', roleCode: 'nutritionist' }).id;
  ids.allan = auth.createUser(db, { username: 'allan', password: PASSWORD, name: 'Allan', roleCode: 'superuser' }).id;
  for (const [role, username] of [['personal', 'rosa'], ['nutritionist', 'nut'], ['superuser', 'allan']]) {
    const { token } = auth.login(db, { username, password: PASSWORD, ip: '127.0.0.1' });
    tokens[role] = token;
    cookies[role] = `rm_session=${token}`;
  }
  server = http.createServer(createApp(db));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

describe('acesso: só o superuser', () => {
  const routes = [
    ['GET', '/admin/settings'],
    ['PUT', '/admin/settings'],
    ['GET', '/admin/devices'],
    ['DELETE', '/admin/devices/inexistente'],
    ['GET', '/admin/sessions'],
    ['DELETE', '/admin/sessions/1'],
  ];
  it.each(routes)('%s %s: personal e nutricionista recebem 403 AUTH-306', async (method, routePath) => {
    for (const role of ['personal', 'nutritionist']) {
      const res = await call(role, method, routePath, method === 'PUT' ? {} : undefined);
      expect(res.status, role).toBe(403);
      expect((await res.json()).code).toBe('AUTH-306');
    }
  });
});

describe('configurações do painel', () => {
  it('padrões: backup 03:00, disco 1 GB, trilha e erros com 90 dias', async () => {
    const res = await call('superuser', 'GET', '/admin/settings');
    expect(await res.json()).toEqual({ backup_time: '03:00', disk_alert_gb: 1, audit_retention_days: 90, error_retention_days: 90 });
  });

  it('valor inválido: 422 com o campo destacado, e nada é gravado', async () => {
    const res = await call('superuser', 'PUT', '/admin/settings', { backup_time: '25:00', disk_alert_gb: 0, audit_retention_days: 10 });
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(Object.keys(body.errors).sort()).toEqual(['audit_retention_days', 'backup_time', 'disk_alert_gb']);
    expect(readAdminSettings(db).disk_alert_gb).toBe(1);
  });

  it('campo desconhecido é recusado (não grava nada no meio)', async () => {
    const res = await call('superuser', 'PUT', '/admin/settings', { disk_alert_gb: 3, apagar_tudo: true });
    expect(res.status).toBe(422);
    expect((await res.json()).errors.apagar_tudo).toBeDefined();
    expect(readAdminSettings(db).disk_alert_gb).toBe(1);
  });

  it('valores válidos são gravados e o backup passa a usar o horário novo', async () => {
    const res = await call('superuser', 'PUT', '/admin/settings', { backup_time: '02:30', disk_alert_gb: 5, audit_retention_days: 365 });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ backup_time: '02:30', disk_alert_gb: 5, audit_retention_days: 365, error_retention_days: 90 });
    expect(backupTime(db)).toBe('02:30');
    expect((await call('superuser', 'GET', '/admin/settings')).status).toBe(200);
  });

  it('a trilha guarda só os nomes dos campos alterados, nunca os valores', () => {
    const row = db.prepare("SELECT action, detail FROM audit_log WHERE action = 'configuracao_alterada' ORDER BY id DESC LIMIT 1").get();
    expect(row.detail).toBe('campos: backup_time, disk_alert_gb, audit_retention_days');
    expect(row.detail).not.toMatch(/02:30|365/);
  });

  it('salvar sem mudar nada não grava linha na trilha', () => {
    const before = db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'configuracao_alterada'").get().n;
    saveAdminSettings(db, ACTOR, { disk_alert_gb: 5 });
    const after = db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'configuracao_alterada'").get().n;
    expect(after).toBe(before);
  });
});

describe('limite do alerta de disco', () => {
  // 2 GB livres de um disco de 100 GB (blocos de 4 KB).
  const statfs = () => ({ bsize: 4096, blocks: (100 * 1024 ** 3) / 4096, bavail: (2 * 1024 ** 3) / 4096 });

  it('com o padrão de 1 GB, 2 GB livres não geram alerta', () => {
    saveAdminSettings(db, ACTOR, { disk_alert_gb: 1 });
    expect(health(db, { statfs, backup: {} }).alerts).toEqual([]);
  });

  it('com o limite de 5 GB, os mesmos 2 GB livres geram o alerta DISK-301', () => {
    saveAdminSettings(db, ACTOR, { disk_alert_gb: 5 });
    const alerts = health(db, { statfs, backup: {} }).alerts;
    expect(alerts.map((a) => a.code)).toEqual(['DISK-301']);
  });
});

describe('retenção da trilha e dos erros', () => {
  const at = (days) => new Date(Date.now() - days * DAY).toISOString();

  it('limpeza apaga só o que passou da retenção, nas duas tabelas', () => {
    db.exec('DELETE FROM audit_log; DELETE FROM error_log;');
    db.prepare('INSERT INTO audit_log (at, action) VALUES (?, ?)').run(at(200), 'antigo');
    db.prepare('INSERT INTO audit_log (at, action) VALUES (?, ?)').run(at(2), 'recente');
    db.prepare('INSERT INTO error_log (at, code, status) VALUES (?, ?, ?)').run(at(120), 'X', 500);
    db.prepare('INSERT INTO error_log (at, code, status) VALUES (?, ?, ?)').run(at(5), 'Y', 500);
    saveAdminSettings(db, ACTOR, { audit_retention_days: 90, error_retention_days: 90 });
    expect(db.prepare("SELECT action FROM audit_log WHERE action != 'configuracao_alterada' ORDER BY id").all().map((r) => r.action))
      .toEqual(['recente']);
    expect(db.prepare('SELECT code FROM error_log').all().map((r) => r.code)).toEqual(['Y']);
  });

  it('mudar a retenção aplica já (sem esperar a limpeza diária)', () => {
    db.prepare('INSERT INTO audit_log (at, action) VALUES (?, ?)').run(at(45), 'quarenta_e_cinco_dias');
    saveAdminSettings(db, ACTOR, { audit_retention_days: 30 });
    const left = db.prepare("SELECT action FROM audit_log WHERE action = 'quarenta_e_cinco_dias'").all();
    expect(left).toEqual([]);
  });

  it('purgeExpiredLogs devolve quantos registros saíram', () => {
    db.prepare('INSERT INTO error_log (at, code, status) VALUES (?, ?, ?)').run(at(400), 'Z', 500);
    expect(purgeExpiredLogs(db)).toEqual({ audit_removed: 0, errors_removed: 1 });
  });
});

describe('sessões e celulares da própria conta do superuser', () => {
  it('lista as sessões ativas sem expor token nem hash', async () => {
    const res = await call('superuser', 'GET', '/admin/sessions');
    const text = await res.text();
    expect(text).not.toContain(tokens.superuser);
    expect(text).not.toContain('token_hash');
    const { items } = JSON.parse(text);
    expect(items.find((s) => s.current)).toBeDefined();
  });

  it('revoga outra sessão da própria conta (204) e ela some da lista', async () => {
    const { token } = auth.login(db, { username: 'allan', password: PASSWORD, ip: '127.0.0.1' });
    const other = db.prepare('SELECT id FROM sessions WHERE token_hash IS NOT NULL AND user_id = ? ORDER BY id DESC LIMIT 1').get(ids.allan);
    expect(token).toBeTruthy();
    const res = await call('superuser', 'DELETE', `/admin/sessions/${other.id}`);
    expect(res.status).toBe(204);
    const { items } = await (await call('superuser', 'GET', '/admin/sessions')).json();
    expect(items.map((s) => s.id)).not.toContain(other.id);
    expect(db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'sessao_revogada'").get().n).toBeGreaterThan(0);
  });

  it('não revoga a sessão em uso por esta rota (422)', async () => {
    const current = db.prepare('SELECT id FROM sessions WHERE user_id = ? AND revoked_at IS NULL ORDER BY id DESC').all(ids.allan);
    const mine = (await (await call('superuser', 'GET', '/admin/sessions')).json()).items.find((s) => s.current);
    expect(current.length).toBeGreaterThan(0);
    const res = await call('superuser', 'DELETE', `/admin/sessions/${mine.id}`);
    expect(res.status).toBe(422);
  });

  it('revoga sessão de outra conta (204), que sai da lista, e a trilha guarda só o nome da conta', async () => {
    const rosaSession = auth.login(db, { username: 'rosa', password: PASSWORD, ip: '127.0.0.1' });
    const row = db.prepare('SELECT id FROM sessions WHERE token_hash IS NOT NULL AND user_id = ? ORDER BY id DESC LIMIT 1').get(ids.rosa);
    expect(rosaSession.token).toBeTruthy();
    const res = await call('superuser', 'DELETE', `/admin/sessions/${row.id}`);
    expect(res.status).toBe(204);
    const { items } = await (await call('superuser', 'GET', '/admin/sessions')).json();
    expect(items.map((s) => s.id)).not.toContain(row.id);
    const audit = db.prepare("SELECT detail FROM audit_log WHERE action = 'sessao_revogada' ORDER BY id DESC LIMIT 1").get();
    expect(audit.detail).toBe('usuário: rosa');
  });

  it('a lista mostra usuário e papel de cada sessão, e a sessão revogada de novo responde 404', async () => {
    const { items } = await (await call('superuser', 'GET', '/admin/sessions')).json();
    const mine = items.find((s) => s.current);
    expect(mine.user).toEqual({ username: 'allan', name: 'Allan', role_code: 'superuser' });
    const res = await call('superuser', 'DELETE', '/admin/sessions/999999');
    expect(res.status).toBe(404);
  });

  it('lista os celulares ativos e revoga pelo painel (204), com trilha', async () => {
    const device = devices.registerDevice(db, { platform: 'android' });
    const list = await (await call('superuser', 'GET', '/admin/devices')).json();
    expect(list.items.map((d) => d.device_id ?? d.id)).toContain(device.device_id);
    const res = await call('superuser', 'DELETE', `/admin/devices/${device.device_id}`);
    expect(res.status).toBe(204);
    const after = await (await call('superuser', 'GET', '/admin/devices')).json();
    expect(after.items.map((d) => d.device_id ?? d.id)).not.toContain(device.device_id);
    expect(db.prepare("SELECT COUNT(*) AS n FROM audit_log WHERE action = 'celular_revogado'").get().n).toBe(1);
  });
});
