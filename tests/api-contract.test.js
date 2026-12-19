// Teste de contrato: confere que as rotas de server/app.js e docs/arquitetura/openapi.yaml batem.
// Lê os dois arquivos como texto (sem subir o servidor nem o banco). Rota nova sem contrato, ou
// contrato sem rota, reprova o teste. RN: contrato é a fonte da verdade (padroes.md).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appSource = fs.readFileSync(path.join(root, 'server/app.js'), 'utf8');
const contractSource = fs.readFileSync(path.join(root, 'docs/arquitetura/openapi.yaml'), 'utf8');

// Divergências que já existem hoje. Cada uma tem a razão. Quando o contrato ou a rota forem
// alinhados, a linha sai desta lista (o teste de "exceção obsoleta" avisa).
// Rotas que estão no app mas faltam no yaml. Hoje o contrato cobre tudo; qualquer rota nova
// sem contrato reprova o teste.
const ROUTES_MISSING_FROM_CONTRACT = [];

// Rotas que estão no yaml (ADRs 0002 a 0011: sync, dispositivos, backup, acesso) mas ainda não
// foram implementadas no app. Trabalho futuro das próximas tarefas da spec.
const ROUTES_MISSING_FROM_APP = [
  'GET /system/status',
  'PUT /system/lan-hostname',
  'GET /devices',
  'POST /devices',
  'PATCH /devices/{deviceId}',
  'DELETE /devices/{deviceId}',
  'GET /sync/snapshot',
  'POST /sync/push',
  'GET /conflicts',
  'POST /conflicts/{id}/resolve',
  'GET /notifications',
  'POST /notifications/{id}/read',
  'POST /notifications/{id}/dismiss',
  'GET /backup',
  'PUT /backup/settings',
  'POST /backup/password',
  'POST /backup/run',
  'POST /backup/restore',
  'POST /appointments/{id}/exercise-marks',
  'POST /exercise-marks/{uid}/undo',
  'GET /appointments/{id}/reschedule-suggestions',
];

// Converte o parâmetro do Express (":id") para a notação do OpenAPI ("{id}").
const toOpenApiPath = (routePath) => routePath.replace(/:(\w+)/g, '{$1}');

// Lê as rotas do roteador /api em server/app.js: api.get('/x', ...), api.post(...), api.use('/x', ...).
// O catch-all api.use(fn) sem caminho não é uma rota de contrato e fica de fora.
function routesInCode(source) {
  const found = new Set();
  for (const match of source.matchAll(/\bapi\.(get|post|put|patch|delete|use)\(\s*'([^']+)'/g)) {
    found.add(`${match[1].toUpperCase()} ${toOpenApiPath(match[2])}`);
  }
  return found;
}

// Lê as rotas do yaml: cada chave de caminho ("/x":) seguida de métodos (    get:).
// Leitura por texto de propósito: não adiciona dependência de parser YAML ao projeto.
function routesInContract(source) {
  const found = new Set();
  let currentPath = null;
  for (const line of source.split(/\r?\n/)) {
    const pathMatch = line.match(/^ {2}"(\/[^"]*)":\s*$/);
    if (pathMatch) {
      currentPath = pathMatch[1];
      continue;
    }
    if (/^\S/.test(line)) {
      currentPath = null;
      continue;
    }
    const methodMatch = currentPath && line.match(/^ {4}(get|post|put|patch|delete):/);
    if (methodMatch) found.add(`${methodMatch[1].toUpperCase()} ${currentPath}`);
  }
  return found;
}

const codeRoutes = routesInCode(appSource);
const contractRoutes = routesInContract(contractSource);

describe('contrato da API: server/app.js x docs/arquitetura/openapi.yaml', () => {
  it('lê rotas dos dois lados (leitura não ficou vazia)', () => {
    expect(codeRoutes.size).toBeGreaterThan(40);
    expect(contractRoutes.size).toBeGreaterThan(40);
  });

  it('toda rota do app está no yaml, exceto as divergências conhecidas', () => {
    const missing = [...codeRoutes].filter(
      (route) => !contractRoutes.has(route) && !ROUTES_MISSING_FROM_CONTRACT.includes(route),
    );
    expect(missing, 'rota nova no app sem entrada em openapi.yaml').toEqual([]);
  });

  it('toda rota do yaml existe no app, exceto as divergências conhecidas', () => {
    const missing = [...contractRoutes].filter(
      (route) => !codeRoutes.has(route) && !ROUTES_MISSING_FROM_APP.includes(route),
    );
    expect(missing, 'rota no yaml que o app não implementa').toEqual([]);
  });

  it('as listas de exceção não guardam rota que já foi resolvida', () => {
    const staleContract = ROUTES_MISSING_FROM_CONTRACT.filter((route) => contractRoutes.has(route) || !codeRoutes.has(route));
    const staleApp = ROUTES_MISSING_FROM_APP.filter((route) => codeRoutes.has(route) || !contractRoutes.has(route));
    expect(staleContract, 'remova da lista ROUTES_MISSING_FROM_CONTRACT').toEqual([]);
    expect(staleApp, 'remova da lista ROUTES_MISSING_FROM_APP').toEqual([]);
  });
});
