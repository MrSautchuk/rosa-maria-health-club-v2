// Testes da tabela de permissões por papel (RN-S4): shared/domain/permissions.js.
// Confere: a Rosa (personal) usa tudo; nutritionist e superuser não usam as rotas atuais; rota fora da
// tabela fica fechada; variações de caminho não abrem brecha; e toda rota de server/app.js está na tabela
// ou na lista de públicas (teste de enumeração, lendo o código como texto).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROUTE_ROLES, PUBLIC_ROUTES, rolesForRoute, normalizeRoutePath } from '../shared/domain/permissions.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHANGE_PASSWORD = 'POST /auth/change-password';
const NON_PERSONAL = ['nutritionist', 'superuser'];

// Uma rota da tabela com os parâmetros trocados por 1 (ex.: 'GET /students/{id}' -> ['GET', '/students/1']).
const concreteRoutes = Object.keys(ROUTE_ROLES).map((key) => {
  const [method, routePath] = key.split(' ');
  return [method, routePath.replace(/\{[^}]+\}/g, '1'), key];
});

// Painel do Allan (/admin/*): só o superuser. As demais são as rotas da Rosa e da sessão.
const ADMIN_ROUTES = concreteRoutes.filter(([, concrete]) => concrete.startsWith('/admin/') || concrete.startsWith('/demo/'));
// GET /system/status e /backup são só do superuser (autorizado em 22/12/2026): saem destas listas de personal.
const CURRENT_ROUTES = concreteRoutes.filter(([, concrete]) => !concrete.startsWith('/admin/') && !concrete.startsWith('/demo/') && concrete !== '/system/status' && !concrete.startsWith('/backup') && !concrete.startsWith('/nutritionist/'));

describe('rotas atuais (tabela ROUTE_ROLES)', () => {
  it.each(CURRENT_ROUTES)('personal acessa %s %s', (method, concrete) => {
    expect(rolesForRoute(method, concrete)).toContain('personal');
  });

  it.each(CURRENT_ROUTES.filter(([, , key]) => key !== CHANGE_PASSWORD))(
    'nutritionist e superuser recebem 403 em %s %s (e fora da tabela não há brecha)',
    (method, concrete) => {
      const roles = rolesForRoute(method, concrete) ?? [];
      for (const role of NON_PERSONAL) expect(roles).not.toContain(role);
    },
  );

  it('troca de senha vale para qualquer papel logado (sessão, não é do negócio)', () => {
    expect(rolesForRoute('POST', '/auth/change-password')).toEqual(['personal', 'nutritionist', 'superuser']);
  });
});

describe('rotas /admin/ (painel do superuser)', () => {
  it('a tabela tem as rotas /admin/ (teste não ficou vazio)', () => {
    expect(ADMIN_ROUTES.length).toBeGreaterThan(0);
  });

  // Personal e nutritionist ficam de fora; só o superuser passa.
  it.each(ADMIN_ROUTES)('%s %s: só superuser (personal e nutritionist negados)', (method, concrete) => {
    expect(rolesForRoute(method, concrete)).toEqual(['superuser']);
  });
});

describe('rota fora da tabela fica fechada', () => {
  it('caminho que não existe devolve null, até para personal', () => {
    expect(rolesForRoute('GET', '/nao-existe')).toBeNull();
    expect(rolesForRoute('GET', '/auth/register')).toBeNull();
  });

  it('método que a rota não tem devolve null', () => {
    expect(rolesForRoute('PATCH', '/students/1')).toBeNull();
    expect(rolesForRoute('DELETE', '/students/1')).toBeNull();
  });

  it('caractere fora do ASCII (K de Kelvin) não vira outra rota', () => {
    expect(rolesForRoute('GET', '/students/1K')).toBeNull();
    expect(normalizeRoutePath('/Students/1K')).toBe('/students/1K');
  });
});

describe('variações de caminho não abrem brecha', () => {
  // Estas formas o Express trata como a mesma rota: o papel é o da rota.
  it.each(['/students/1/', '/STUDENTS/1', '/Students/1/'])('%s é a mesma rota de /students/1 (só personal)', (p) => {
    const roles = rolesForRoute('GET', p);
    expect(roles).toEqual(['personal']);
  });

  // Estas formas não são caminho canônico: ninguém passa, nem personal.
  it.each(['/students%2f1', '/students//1', '/students/1;x=1', '/students/1%3Bx', '/students/%31', '/students/%zz'])(
    '%s recebe null (403) para todos os papéis',
    (p) => {
      expect(rolesForRoute('GET', p)).toBeNull();
    },
  );

  it.each(['/students/1;x=1', '/students%2f1', '/students//1'])('%s nunca dá papel a nutritionist ou superuser', (p) => {
    for (const role of NON_PERSONAL) expect(rolesForRoute('GET', p) ?? []).not.toContain(role);
  });

  it('HEAD e OPTIONS não estão na tabela (o middleware trata HEAD como GET)', () => {
    expect(rolesForRoute('HEAD', '/students/1')).toBeNull();
    expect(rolesForRoute('OPTIONS', '/students/1')).toBeNull();
  });
});

describe('enumeração: toda rota de server/app.js está na tabela ou nas públicas', () => {
  const appSource = fs.readFileSync(path.join(ROOT, 'server/app.js'), 'utf8');

  // Mesma ideia do parser de tests/api-contract.test.js: lê api.get('/x', ...) como texto.
  const routesInApp = [...appSource.matchAll(/\bapi\.(get|post|put|patch|delete)\(\s*'([^']+)'/g)]
    .map((m) => `${m[1].toUpperCase()} ${m[2].replace(/:(\w+)/g, '{$1}')}`);

  it('lê as rotas do app (leitura não ficou vazia)', () => {
    expect(routesInApp.length).toBeGreaterThan(40);
  });

  it('nenhuma rota do app fica sem papel nem na lista de públicas', () => {
    const known = new Set([...Object.keys(ROUTE_ROLES), ...PUBLIC_ROUTES]);
    expect(routesInApp.filter((route) => !known.has(route))).toEqual([]);
  });

  it('nenhuma entrada da tabela ou das públicas aponta para rota que não existe no app', () => {
    const inApp = new Set(routesInApp);
    const stale = [...Object.keys(ROUTE_ROLES), ...PUBLIC_ROUTES].filter((route) => !inApp.has(route));
    expect(stale).toEqual([]);
  });
});
