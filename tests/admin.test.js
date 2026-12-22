// Testes do painel administrativo do superuser (docs/spec/painel-administrativo.md): senha provisória,
// gestão de usuários, regras do último superuser, trilha e registro de erros, retenção de 180 dias,
// saúde do sistema e bloqueio de papéis que não são superuser (403) em todas as rotas /admin.
import http from 'node:http';
import fs from 'node:fs';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';
import * as admin from '../server/services/admin.js';
import { generateTemporaryPassword } from '../server/services/temporary-password.js';
import { findPasswordProblem } from '../server/services/password-policy.js';
import { loginAndAudit } from '../server/services/login-audit.js';

const PASSWORD = 'cafe-da-manha-2026';
const TEMP_FORMAT = /^[ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789]{4}(-[ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789]{4}){3}$/;

let db, actor;
function setup() {
  auth.clearRateLimit();
  db = openDb(':memory:');
  const allan = auth.createUser(db, { username: 'allan', password: PASSWORD, name: 'Allan', roleCode: 'superuser' });
  actor = { id: allan.id, username: 'allan', role_code: 'superuser' };
}

// Código HTTP do erro lançado pela função (undefined se não lançou).
const statusOf = (fn) => { try { fn(); return undefined; } catch (err) { return err.status; } };

// Tudo o que o sistema guarda em tabelas sensíveis a vazamento de senha (para conferir que nada vaza).
const dumpAll = () => JSON.stringify(['users', 'sessions', 'audit_log', 'error_log'].map((t) => db.prepare(`SELECT * FROM ${t}`).all()));

const userRow = (username) => db.prepare('SELECT * FROM users WHERE username = ?').get(username);
describe('senha provisória', () => {
  it('tem 16 caracteres em 4 grupos de 4, sem 0, O, 1, l ou I, e passa na política de senha', () => {
    for (let i = 0; i < 50; i += 1) {
      const password = generateTemporaryPassword('ana');
      expect(password).toMatch(TEMP_FORMAT);
      expect(password).not.toMatch(/[0O1lI]/);
      expect(findPasswordProblem(password, 'ana')).toBeNull();
    }
  });
});

describe('criar usuário', () => {
  beforeEach(setup);

  it('devolve a senha provisória uma vez, grava só o hash e marca a troca obrigatória', () => {
    const out = admin.createUser(db, actor, { name: 'Ana', username: 'ana', role_code: 'personal', contact: '11 90000-0000' });
    expect(out.temporary_password).toMatch(TEMP_FORMAT);
    expect(out.user).toMatchObject({ username: 'ana', contact: '11 90000-0000', state: 'troca_pendente' });
    expect(userRow('ana').must_change_password).toBe(1);
    expect(userRow('ana').password_hash.startsWith('scrypt$')).toBe(true);
    expect(dumpAll()).not.toContain(out.temporary_password);
  });

  it('a senha provisória entra no login e a troca fica pendente', () => {
    const out = admin.createUser(db, actor, { name: 'Ana', username: 'ana', role_code: 'personal', contact: '' });
    const logged = auth.login(db, { username: 'ana', password: out.temporary_password });
    expect(logged.user.must_change_password).toBe(true);
  });

  it('registra a ação na trilha sem a senha', () => {
    const out = admin.createUser(db, actor, { name: 'Ana', username: 'ana', role_code: 'personal', contact: '' });
    const [entry] = admin.listAudit(db, { action: 'usuario_criado' }).items;
    expect(entry).toMatchObject({ actor_username: 'allan', target_type: 'usuario' });
    expect(JSON.stringify(entry)).not.toContain(out.temporary_password);
  });

  it('recusa papel inválido (422) e nome de usuário repetido (409)', () => {
    const bad = { name: 'X', username: 'xadrez', role_code: 'admin', contact: '' };
    expect(statusOf(() => admin.createUser(db, actor, bad))).toBe(422);
    admin.createUser(db, actor, { name: 'Ana', username: 'ana', role_code: 'personal', contact: '' });
    const again = { name: 'Ana 2', username: 'ana', role_code: 'personal', contact: '' };
    expect(statusOf(() => admin.createUser(db, actor, again))).toBe(409);
  });
});

describe('listar usuários e estados', () => {
  beforeEach(setup);

  it('mostra ativo, inativo, bloqueado e troca pendente', () => {
    admin.createUser(db, actor, { name: 'Ana', username: 'ana', role_code: 'personal', contact: '' });
    auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa', roleCode: 'personal' });
    const bia = auth.createUser(db, { username: 'bia', password: PASSWORD, name: 'Bia', roleCode: 'nutritionist' });
    admin.updateUser(db, actor, bia.id, { active: false });
    for (let i = 0; i < 5; i += 1) {
      expect(statusOf(() => auth.login(db, { username: 'rosa', password: 'errada-errada-1', ip: '10.0.0.1' }))).toBeDefined();
    }
    const states = Object.fromEntries(admin.listUsers(db).map((u) => [u.username, u.state]));
    expect(states).toEqual({ allan: 'ativo', ana: 'troca_pendente', rosa: 'bloqueado', bia: 'inativo' });
  });
});

describe('alterar usuário', () => {
  beforeEach(setup);

  it('altera nome, contato e papel de outro usuário', () => {
    const target = admin.createUser(db, actor, { name: 'Ana', username: 'ana', role_code: 'personal', contact: '' }).user;
    const updated = admin.updateUser(db, actor, target.id, { name: 'Ana Lima', contact: 'ana@exemplo.com', role_code: 'nutritionist' });
    expect(updated).toMatchObject({ name: 'Ana Lima', contact: 'ana@exemplo.com', role_code: 'nutritionist' });
  });

  it('não deixa o superuser mudar o próprio papel nem se desativar (422)', () => {
    expect(statusOf(() => admin.updateUser(db, actor, actor.id, { role_code: 'personal' }))).toBe(422);
    expect(statusOf(() => admin.updateUser(db, actor, actor.id, { active: false }))).toBe(422);
  });

  it('não deixa rebaixar nem desativar o último superuser ativo (422)', () => {
    const outsider = { id: 999, username: 'outro', role_code: 'superuser' };
    expect(statusOf(() => admin.updateUser(db, outsider, actor.id, { role_code: 'personal' }))).toBe(422);
    expect(statusOf(() => admin.updateUser(db, outsider, actor.id, { active: false }))).toBe(422);
  });

  it('desativar revoga as sessões do usuário', () => {
    const target = auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa', roleCode: 'personal' });
    const { token } = auth.login(db, { username: 'rosa', password: PASSWORD });
    admin.updateUser(db, actor, target.id, { active: false });
    expect(auth.authenticateSession(db, token)).toBeNull();
  });
});

describe('redefinir senha e desbloquear', () => {
  beforeEach(setup);

  it('redefinir gera senha nova, obriga a troca e derruba as sessões antigas', () => {
    const target = auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa', roleCode: 'personal' });
    const { token } = auth.login(db, { username: 'rosa', password: PASSWORD });
    const out = admin.resetPassword(db, actor, target.id);
    expect(out.temporary_password).toMatch(TEMP_FORMAT);
    expect(statusOf(() => auth.login(db, { username: 'rosa', password: PASSWORD }))).toBeDefined();
    expect(auth.authenticateSession(db, token)).toBeNull();
    expect(userRow('rosa').must_change_password).toBe(1);
    expect(dumpAll()).not.toContain(out.temporary_password);
  });

  it('desbloquear libera o login de quem foi travado por tentativas', () => {
    const target = auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa', roleCode: 'personal' });
    for (let i = 0; i < 5; i += 1) {
      expect(statusOf(() => auth.login(db, { username: 'rosa', password: 'errada-errada-1', ip: '10.0.0.2' }))).toBeDefined();
    }
    expect(auth.isLoginLocked('rosa')).toBe(true);
    admin.unlockUser(db, actor, target.id);
    expect(auth.isLoginLocked('rosa')).toBe(false);
    expect(auth.login(db, { username: 'rosa', password: PASSWORD, ip: '10.0.0.2' }).user.username).toBe('rosa');
  });
});

describe('excluir usuário', () => {
  beforeEach(setup);

  it('não deixa excluir a si mesmo nem o último superuser (422)', () => {
    expect(statusOf(() => admin.deleteUser(db, actor, actor.id))).toBe(422);
    const outsider = { id: 999, username: 'outro', role_code: 'superuser' };
    expect(statusOf(() => admin.deleteUser(db, outsider, actor.id))).toBe(422);
  });

  it('recém-criado e sem uso é apagado de verdade', () => {
    const target = admin.createUser(db, actor, { name: 'Ana', username: 'ana', role_code: 'personal', contact: '' }).user;
    expect(admin.deleteUser(db, actor, target.id)).toEqual({ deleted: true, deactivated: false });
    expect(userRow('ana')).toBeUndefined();
  });

  it('com histórico (ação sobre ele) é desativado e não apagado', () => {
    const target = admin.createUser(db, actor, { name: 'Ana', username: 'ana', role_code: 'personal', contact: '' }).user;
    admin.resetPassword(db, actor, target.id);
    expect(admin.deleteUser(db, actor, target.id)).toEqual({ deleted: false, deactivated: true });
    expect(userRow('ana').active).toBe(0);
  });
});

describe('trilha de auditoria e registro de erros', () => {
  beforeEach(setup);
  const insertAudit = (count) => {
    for (let i = 0; i < count; i += 1) admin.writeAudit(db, { actor, action: 'teste', detail: `n${i}` });
  };

  it('lista 50 por padrão e no máximo 200, mais recentes primeiro', () => {
    insertAudit(210);
    expect(admin.listAudit(db).items).toHaveLength(50);
    expect(admin.listAudit(db, { limit: 500 }).items).toHaveLength(200);
    expect(admin.listAudit(db, { limit: 2 }).items[0].detail).toBe('n209');
  });

  it('filtra por ação e por usuário', () => {
    admin.writeAudit(db, { actor, action: 'login_ok' });
    admin.writeAudit(db, { actor: { username: 'outra' }, action: 'login_falha' });
    expect(admin.listAudit(db, { action: 'login_falha' }).items).toHaveLength(1);
    expect(admin.listAudit(db, { user: 'allan' }).items.every((e) => e.actor_username === 'allan')).toBe(true);
  });

  it('filtra registro de erros por código', () => {
    admin.logError(db, { requestId: 'abc12345', code: 'AUTH-306', username: 'nut', status: 403, route: 'GET /api/admin/users' });
    admin.logError(db, { requestId: 'def67890', code: 'ERRO-500', username: 'rosa', status: 500, route: 'GET /api/day' });
    const found = admin.listErrors(db, { code: 'ERRO-500' }).items;
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ request_id: 'def67890', username: 'rosa' });
  });

  it('retenção: apaga logs com mais de 180 dias e mantém os recentes', () => {
    const now = new Date();
    const at = (days) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO audit_log (at, actor_username, action) VALUES (?, ?, ?)').run(at(181), 'allan', 'velho');
    db.prepare('INSERT INTO audit_log (at, actor_username, action) VALUES (?, ?, ?)').run(at(179), 'allan', 'novo');
    db.prepare('INSERT INTO error_log (at, code, status) VALUES (?, ?, ?)').run(at(200), 'ERRO-500', 500);
    db.prepare('INSERT INTO error_log (at, code, status) VALUES (?, ?, ?)').run(at(5), 'ERRO-500', 500);
    expect(admin.purgeOldLogs(db, now)).toEqual({ audit: 1, errors: 1 });
    expect(admin.listAudit(db).items.map((e) => e.action)).toEqual(['novo']);
    expect(admin.listErrors(db).items).toHaveLength(1);
  });

  it('logs não guardam senha digitada nem senha provisória', () => {
    const typed = 'senha-digitada-errada-2026';
    expect(statusOf(() => loginAndAudit(db, { username: typed, password: 'x-x-x', ip: '10.0.0.3' }))).toBe(401);
    expect(admin.listAudit(db, { action: 'login_falha' }).items[0]).toMatchObject({ actor_username: null, detail: 'usuario_inexistente' });
    admin.logError(db, { requestId: 'abc12345', code: 'ERRO-500', status: 500, detail: 'falha genérica' });
    const out = admin.resetPassword(db, actor, actor.id);
    expect(dumpAll()).not.toContain(typed);
    expect(dumpAll()).not.toContain(out.temporary_password);
  });
});

describe('saúde do sistema', () => {
  beforeEach(setup);

  it('informa versão, disco e tamanho do banco; backup e sincronização ainda são nulos', () => {
    const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    const info = admin.health(db);
    expect(info.version).toBe(pkg.version);
    expect(info.disk_free_bytes).toBeGreaterThan(0);
    expect(info.db_size_bytes).toBeGreaterThan(0);
    expect(info.last_backup).toBeNull();
    expect(info.last_sync).toBeNull();
  });
});

describe('rotas /admin pelo HTTP', () => {
  const ADMIN_ROUTES = [
    ['GET', '/admin/users'], ['POST', '/admin/users'], ['PUT', '/admin/users/1'], ['DELETE', '/admin/users/1'],
    ['POST', '/admin/users/1/reset-password'], ['POST', '/admin/users/1/unlock'],
    ['GET', '/admin/audit'], ['GET', '/admin/errors'], ['GET', '/admin/health'],
  ];
  let server, base;
  const cookies = {};

  beforeEach(async () => {
    setup();
    auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa', roleCode: 'personal' });
    auth.createUser(db, { username: 'nut', password: PASSWORD, name: 'Nutri', roleCode: 'nutritionist' });
    for (const username of ['allan', 'rosa', 'nut']) {
      cookies[username] = `rm_session=${auth.login(db, { username, password: PASSWORD, ip: '127.0.0.1' }).token}`;
    }
    server = http.createServer(createApp(db));
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  });

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
  });

  const call = (username, method, routePath) => fetch(`${base}/api${routePath}`, {
    method,
    headers: { Cookie: cookies[username], 'Content-Type': 'application/json' },
    body: method === 'GET' ? undefined : '{}',
  });

  it.each(['rosa', 'nut'])('%s (não superuser) recebe 403 em todas as rotas /admin', async (username) => {
    const statuses = [];
    for (const [method, routePath] of ADMIN_ROUTES) statuses.push((await call(username, method, routePath)).status);
    expect(statuses).toEqual(ADMIN_ROUTES.map(() => 403));
  });

  it('superuser lista usuários; cada resposta traz X-Request-Id; o erro 403 vai para o registro', async () => {
    const ok = await call('allan', 'GET', '/admin/users');
    expect(ok.status).toBe(200);
    expect((await ok.json()).items.length).toBeGreaterThan(0);
    expect(ok.headers.get('x-request-id')).toMatch(/^[0-9a-f]{8}$/);

    const denied = await call('nut', 'GET', '/admin/users');
    const requestId = denied.headers.get('x-request-id');
    const [logged] = admin.listErrors(db, { code: 'AUTH-306' }).items;
    expect(logged).toMatchObject({ request_id: requestId, username: 'nut', role_code: 'nutritionist', status: 403 });
  });

  it('login com sucesso atualiza último acesso e grava na trilha; falha grava sem senha', async () => {
    const login = (password) => fetch(`${base}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'rosa', password }),
    });
    expect((await login(PASSWORD)).status).toBe(200);
    expect(userRow('rosa').last_login_at).not.toBeNull();
    expect(admin.listAudit(db, { action: 'login_ok' }).items[0].actor_username).toBe('rosa');

    await login('senha-errada-do-teste');
    const failed = admin.listAudit(db, { action: 'login_falha' }).items[0];
    expect(failed.actor_username).toBe('rosa');
    expect(dumpAll()).not.toContain('senha-errada-do-teste');
  });
});
