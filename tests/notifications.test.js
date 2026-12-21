// Testes da central de avisos (RF-17, RF-18): serviço, regras no banco, rotas HTTP e permissões.
// Usa banco em memória e um servidor local de teste; nada de porta fixa.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { openDb, wipe } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';
import {
  createNotification, resolveNotification, notifyAbsence, listNotifications,
  markNotificationRead, dismissNotification,
} from '../server/services/notifications.js';
import { dashboard } from '../server/services/dashboard.js';
import { ROUTE_ROLES, rolesForRoute } from '../shared/domain/permissions.js';
import { absenceTexts, targetRouteFor } from '../shared/domain/notifications.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appSource = fs.readFileSync(path.join(ROOT, 'server/app.js'), 'utf8');
const PASSWORD = 'cafe-da-manha-2026';

let db;

beforeEach(() => {
  db = openDb(':memory:');
});

// Confere o status HTTP de um AppError lançado pelo serviço.
const statusOf = (fn) => { try { fn(); } catch (err) { return err.status; } return null; };

const backupFailure = () => ({ kind: 'backup_failed', title: 'Alerta de backup', errorCode: 'BKP-101' });

describe('serviço: criação e duplicidade', () => {
  it('cria um aviso de backup que exige ação e leva à tela de backup', () => {
    const notice = createNotification(db, backupFailure());
    expect(notice.requires_action).toBe(true);
    expect(notice.error_code).toBe('BKP-101');
    expect(notice.target_route).toBe('/configuracoes/backup');
    expect(notice.read_at).toBeNull();
  });

  it('não duplica um aviso aberto do mesmo assunto (devolve null)', () => {
    expect(createNotification(db, backupFailure())).not.toBeNull();
    expect(createNotification(db, backupFailure())).toBeNull();
    expect(listNotifications(db, 'all').items).toHaveLength(1);
  });

  it('cria de novo depois que o assunto foi resolvido', () => {
    createNotification(db, { kind: 'conflict', refType: 'sync_conflict', refId: 7, title: 'Marcação para conferir' });
    expect(resolveNotification(db, 'conflict', 'sync_conflict', 7)).toBe(1);
    expect(createNotification(db, { kind: 'conflict', refType: 'sync_conflict', refId: 7, title: 'Marcação para conferir' })).not.toBeNull();
  });

  it('recusa tipo desconhecido e aviso sem título', () => {
    expect(() => createNotification(db, { kind: 'inventado', title: 'x' })).toThrow('Tipo de aviso inválido.');
    expect(() => createNotification(db, { kind: 'update', title: '' })).toThrow('O aviso precisa de um título.');
  });

  it('o banco não aceita aviso de backup sem exigir ação (CHECK)', () => {
    expect(() => db.prepare(`INSERT INTO notifications (kind, title, requires_action) VALUES ('backup_failed', 'x', 0)`).run()).toThrow();
  });

  it('o banco não aceita código de erro fora do formato RN-06', () => {
    expect(() => db.prepare(`INSERT INTO notifications (kind, title, error_code) VALUES ('update', 'x', 'XYZ-1')`).run()).toThrow();
  });
});

describe('serviço: falta (RF-18) e textos', () => {
  it('monta "<Aluno> faltou, remarcar?" com dia, data e hora (T-11.1)', () => {
    const texts = absenceTexts({ studentName: 'Ana Souza', date: '2026-11-27', startTime: '07:30' });
    expect(texts.title).toBe('Ana Souza faltou, remarcar?');
    expect(texts.body).toBe('Falta de Sex 27/11 às 07:30');
  });

  it('notifyAbsence cria o aviso que pode ser dispensado e leva à remarcação', () => {
    const notice = notifyAbsence(db, { appointmentId: 345, studentName: 'Ana Souza', date: '2026-11-27', startTime: '07:30' });
    expect(notice.kind).toBe('absence');
    expect(notice.requires_action).toBe(false);
    expect(notice.target_route).toBe('/remarcar/345');
    expect(targetRouteFor('absence', '345')).toBe('/remarcar/345');
  });

  it('dispensar a falta ("não vai remarcar") tira o aviso da lista aberta', () => {
    const notice = notifyAbsence(db, { appointmentId: 9, studentName: 'Bia', date: '2026-12-01', startTime: '08:00' });
    const dismissed = dismissNotification(db, notice.id);
    expect(dismissed.dismissed_at).not.toBeNull();
    expect(listNotifications(db, 'open').items).toHaveLength(0);
    expect(listNotifications(db, 'all').items).toHaveLength(1);
  });
});

describe('serviço: listar, ler, dispensar e contar', () => {
  beforeEach(() => {
    createNotification(db, backupFailure());
    createNotification(db, { kind: 'update', refType: 'app_version', refId: '1.4.0', title: 'Sistema atualizado' });
  });

  it('conta avisos abertos e não lidos', () => {
    const list = listNotifications(db, 'open');
    expect(list.open_count).toBe(2);
    expect(list.unread_count).toBe(2);
  });

  it('marcar como lido baixa o não lido sem resolver o assunto', () => {
    const [first] = listNotifications(db, 'open').items;
    const read = markNotificationRead(db, first.id);
    expect(read.read_at).not.toBeNull();
    expect(listNotifications(db, 'open')).toMatchObject({ open_count: 2, unread_count: 1 });
  });

  it('aviso que exige ação não pode ser dispensado (409)', () => {
    const backup = listNotifications(db, 'open').items.find((n) => n.kind === 'backup_failed');
    expect(statusOf(() => dismissNotification(db, backup.id))).toBe(409);
  });

  it('avisos resolvidos somem da lista aberta e aparecem em all', () => {
    resolveNotification(db, 'update', 'app_version', '1.4.0');
    expect(listNotifications(db, 'open').items.map((n) => n.kind)).toEqual(['backup_failed']);
    expect(listNotifications(db, 'all').items).toHaveLength(2);
  });

  it('recusa filtro de status inválido e aviso inexistente (404)', () => {
    expect(statusOf(() => listNotifications(db, 'tudo'))).toBe(422);
    expect(() => markNotificationRead(db, 999)).toThrow('Aviso não encontrado.');
  });

  it('dashboard informa o número do sino (notifications_unread)', () => {
    expect(dashboard(db).notifications_unread).toBe(2);
  });

  it('limpar tudo (wipe) apaga os avisos', () => {
    wipe(db);
    expect(listNotifications(db, 'all').items).toHaveLength(0);
  });
});

describe('permissões e rotas', () => {
  it('as três rotas são só do papel personal', () => {
    expect(rolesForRoute('GET', '/notifications')).toEqual(['personal']);
    expect(rolesForRoute('POST', '/notifications/3/read')).toEqual(['personal']);
    expect(rolesForRoute('POST', '/notifications/3/dismiss')).toEqual(['personal']);
    expect(ROUTE_ROLES).toHaveProperty('GET /notifications');
  });

  it('app.js registra as rotas com a forma literal que o teste de contrato lê', () => {
    expect(appSource).toContain("api.get('/notifications'");
    expect(appSource).toContain("api.post('/notifications/:id/read'");
    expect(appSource).toContain("api.post('/notifications/:id/dismiss'");
  });
});

describe('rotas HTTP da central', () => {
  let server;
  let base;
  let cookies;

  beforeAll(async () => {
    const httpDb = openDb(':memory:');
    auth.createUser(httpDb, { username: 'rosa', password: PASSWORD, name: 'Rosa Maria' });
    auth.createUser(httpDb, { username: 'nut', password: PASSWORD, name: 'Nutri', roleCode: 'nutritionist' });
    cookies = {};
    for (const [role, username] of [['personal', 'rosa'], ['nutritionist', 'nut']]) {
      const { token } = auth.login(httpDb, { username, password: PASSWORD, ip: '127.0.0.1' });
      cookies[role] = `rm_session=${token}`;
    }
    createNotification(httpDb, backupFailure());
    server = http.createServer(createApp(httpDb));
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  const get = (role, url, method = 'GET') => fetch(`${base}/api${url}`, { method, headers: { Cookie: cookies[role] } });

  it('personal lista a central com contadores', async () => {
    const res = await get('personal', '/notifications');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.items).toHaveLength(1);
    expect(body).toMatchObject({ unread_count: 1, open_count: 1 });
    expect(body.items[0]).toMatchObject({ requires_action: true, target_route: '/configuracoes/backup' });
  });

  it('filtro de status inválido responde 422', async () => {
    expect((await get('personal', '/notifications?status=tudo')).status).toBe(422);
  });

  it('dispensar aviso que exige ação responde 409; aviso inexistente, 404', async () => {
    const [notice] = (await (await get('personal', '/notifications')).json()).items;
    expect((await get('personal', `/notifications/${notice.id}/dismiss`, 'POST')).status).toBe(409);
    expect((await get('personal', '/notifications/9999/read', 'POST')).status).toBe(404);
  });

  it('marcar como lido responde 200 e zera o não lido', async () => {
    const [notice] = (await (await get('personal', '/notifications')).json()).items;
    const res = await get('personal', `/notifications/${notice.id}/read`, 'POST');
    expect(res.status).toBe(200);
    expect((await res.json()).read_at).not.toBeNull();
  });

  it('nutricionista recebe 403 na central', async () => {
    expect((await get('nutritionist', '/notifications')).status).toBe(403);
  });
});
