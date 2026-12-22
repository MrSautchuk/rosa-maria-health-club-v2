// Testes de contrato das rotas da marcação por exercício (ADR-0008, RN-S4). Arquivo novo da tarefa #87.
// Lê server/app.js e shared/domain/permissions.js como texto e confere as rotas novas e a saída das antigas.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ROUTE_ROLES, rolesForRoute } from '../shared/domain/permissions.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appSource = fs.readFileSync(path.join(ROOT, 'server/app.js'), 'utf8');

describe('rotas de marcação por exercício', () => {
  it('o app registra as duas rotas novas', () => {
    expect(appSource).toContain("api.post('/appointments/:id/exercise-marks'");
    expect(appSource).toContain("api.post('/exercise-marks/:uid/undo'");
  });

  it('as rotas de treino inteiro (executions) saíram do app e da tabela de permissões', () => {
    expect(appSource).not.toMatch(/api\.post\('\/appointments\/:id\/executions'/);
    expect(appSource).not.toMatch(/api\.post\('\/executions\/:id\/revert'/);
    expect(ROUTE_ROLES).not.toHaveProperty('POST /appointments/{id}/executions');
    expect(ROUTE_ROLES).not.toHaveProperty('POST /executions/{id}/revert');
  });

  it('as rotas novas são só do papel personal (RN-S4)', () => {
    expect(rolesForRoute('POST', '/appointments/12/exercise-marks')).toEqual(['personal']);
    expect(rolesForRoute('POST', '/exercise-marks/3f2a9c1e-0000-4000-8000-000000000000/undo')).toEqual(['personal']);
  });
});
