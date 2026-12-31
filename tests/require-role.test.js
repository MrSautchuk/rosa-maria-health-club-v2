// Teste HTTP do requireRole (RN-S4): a API recusa com 403 (AUTH-306) quem não tem o papel da rota,
// e a Rosa (personal) continua usando tudo. Usa banco em memória; não sobe servidor na porta fixa.
import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';
import { ROUTE_ROLES } from '../shared/domain/permissions.js';

const PASSWORD = 'Cafe-da-manha-2026';
let db;
let server;
let base;
const cookies = {};

// Concreto para cada rota da tabela (parâmetro vira 1), exceto a de sessão, que vale para todos.
const routes = Object.keys(ROUTE_ROLES)
  .filter((key) => key !== 'POST /auth/change-password')
  .map((key) => {
    const [method, routePath] = key.split(' ');
    return [method, routePath.replace(/\{[^}]+\}/g, '1')];
  });

// Rotas /admin/* e /demo/* (apagar tudo, restaurar demonstração) são do superuser. Os testes do superuser usam só as demais (a Rosa e a sessão).
const isAdminRoute = ([, routePath]) => routePath.startsWith('/admin/') || routePath.startsWith('/demo/');
const adminRoutes = routes.filter(isAdminRoute);
// GET /system/status é só do superuser (autorizado em 22/12/2026): sai desta lista de não-admin.
const nonAdminRoutes = routes.filter((route) => !isAdminRoute(route) && route[1] !== '/system/status' && !route[1].startsWith('/backup'));

// Quem recebe 403 AUTH-306 nesta lista de rotas (sem chamar o handler, então sem efeito colateral).
async function collectForbiddenFailures(roles, routeList) {
  const failures = [];
  for (const role of roles) {
    for (const [method, routePath] of routeList) {
      const res = await call(role, method, routePath);
      const body = await res.json().catch(() => ({}));
      if (res.status !== 403 || body.code !== 'AUTH-306') failures.push(`${role} ${method} ${routePath} -> ${res.status}`);
    }
  }
  return failures;
}

async function call(role, method, routePath, extraHeaders = {}) {
  return fetch(`${base}/api${routePath}`, {
    method,
    headers: { Cookie: cookies[role], ...extraHeaders },
    body: method === 'GET' || method === 'HEAD' ? undefined : '{}',
  });
}

beforeAll(async () => {
  db = openDb(':memory:');
  auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa Maria' });
  auth.createUser(db, { username: 'nut', password: PASSWORD, name: 'Nutri', roleCode: 'nutritionist' });
  auth.createUser(db, { username: 'allan', password: PASSWORD, name: 'Allan', roleCode: 'superuser' });
  for (const [role, username] of [['personal', 'rosa'], ['nutritionist', 'nut'], ['superuser', 'allan']]) {
    const { token } = auth.login(db, { username, password: PASSWORD, ip: '127.0.0.1' });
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

describe('requireRole na API', () => {
  it('personal (a Rosa) passa nas rotas atuais: GET /dashboard responde 200', async () => {
    const res = await call('personal', 'GET', '/dashboard');
    expect(res.status).toBe(200);
  });

  it('nutritionist recebe 403 AUTH-306 em TODAS as rotas atuais (antes de qualquer handler)', async () => {
    expect(await collectForbiddenFailures(['nutritionist'], routes.filter(([, p]) => !p.startsWith('/nutritionist/')))).toEqual([]);
  });

  it('superuser recebe 403 AUTH-306 nas rotas que não são /admin/ (antes de qualquer handler)', async () => {
    expect(await collectForbiddenFailures(['superuser'], nonAdminRoutes)).toEqual([]);
  });

  it('nutritionist e personal recebem 403 AUTH-306 em todas as rotas /admin/ (painel só do superuser)', async () => {
    expect(await collectForbiddenFailures(['nutritionist', 'personal'], adminRoutes)).toEqual([]);
  });

  it('superuser passa nas rotas de leitura do painel: GET /admin/users e GET /admin/health não dão 403', async () => {
    expect((await call('superuser', 'GET', '/admin/users')).status).not.toBe(403);
    expect((await call('superuser', 'GET', '/admin/health')).status).not.toBe(403);
  });

  it('o 403 traz a mensagem existente de erro (campo error) para a tela', async () => {
    const res = await call('nutritionist', 'GET', '/students');
    expect(await res.json()).toEqual({ error: 'Seu acesso não permite esta ação.', code: 'AUTH-306' });
  });

  it('rota inexistente dá 403 até para personal (fechado por padrão, antes do 404)', async () => {
    const res = await call('personal', 'GET', '/nao-existe');
    expect(res.status).toBe(403);
    expect((await res.json()).code).toBe('AUTH-306');
  });

  it('HEAD segue o papel do GET: personal passa, nutritionist recebe 403', async () => {
    expect((await call('personal', 'HEAD', '/students')).status).toBe(200);
    expect((await call('nutritionist', 'HEAD', '/students')).status).toBe(403);
  });

  it('caminhos fora do padrão não passam para ninguém (nem para personal)', async () => {
    for (const routePath of ['/students/1;x=1', '/students%2f1', '/students//1', '/students/%zz']) {
      expect((await call('personal', 'GET', routePath)).status, routePath).toBe(403);
      expect((await call('nutritionist', 'GET', routePath)).status, routePath).toBe(403);
    }
  });

  it('troca de senha continua disponível para qualquer papel logado (não recebe 403)', async () => {
    const res = await call('nutritionist', 'POST', '/auth/change-password', { 'Content-Type': 'application/json' });
    expect(res.status).not.toBe(403);
  });

  it('rota pública continua sem cookie (health não passa pelo requireRole)', async () => {
    const res = await fetch(`${base}/api/health`);
    expect(res.status).toBe(200);
  });
});
