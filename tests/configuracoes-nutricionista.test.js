// Configurações da nutricionista (/nutritionist/settings): só a nutricionista usa (403 para os demais),
// padrões, validação sem gravar nada, texto simples, persistência por conta (uma não vê a outra) e trilha
// sem valores. Banco em memória; servidor em porta livre.
import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';

const PASSWORD = 'Cafe-da-manha-2026';
let db;
let server;
let base;
const cookies = {};

async function call(role, method, routePath, body) {
  const headers = { Cookie: cookies[role] };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  return fetch(`${base}/api${routePath}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
}

beforeAll(async () => {
  db = openDb(':memory:');
  auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa Maria' });
  auth.createUser(db, { username: 'nut', password: PASSWORD, name: 'Nutri Ana', roleCode: 'nutritionist' });
  auth.createUser(db, { username: 'nut2', password: PASSWORD, name: 'Nutri Bia', roleCode: 'nutritionist' });
  auth.createUser(db, { username: 'allan', password: PASSWORD, name: 'Allan', roleCode: 'superuser' });
  for (const [role, username] of [['personal', 'rosa'], ['nutritionist', 'nut'], ['nutritionist2', 'nut2'], ['superuser', 'allan']]) {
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

describe('acesso: só a nutricionista', () => {
  it.each([
    ['GET', '/nutritionist/settings'],
    ['PUT', '/nutritionist/settings/profile'],
  ])('%s %s: personal e superuser recebem 403 AUTH-306', async (method, routePath) => {
    for (const role of ['personal', 'superuser']) {
      const res = await call(role, method, routePath, method === 'PUT' ? { name: 'X' } : undefined);
      expect(res.status, role).toBe(403);
      expect((await res.json()).code).toBe('AUTH-306');
    }
  });
});

describe('padrões e gravação por seção', () => {
  it('sem nada gravado, cada seção devolve os padrões', async () => {
    const body = await (await call('nutritionist', 'GET', '/nutritionist/settings')).json();
    expect(body.profile).toEqual({ name: 'Nutri Ana', contact: '', registration: '' });
    expect(body.inbody.columns.test_date).toBe('Test Date / Time');
    expect(body.report).toEqual({ header: '', signature: '' });
    expect(body.notices).toEqual({ assessment_due: true, anamnesis_due: true, new_inbody_exam: true });
  });

  it('perfil válido é gravado e volta no GET', async () => {
    const res = await call('nutritionist', 'PUT', '/nutritionist/settings/profile', {
      name: 'Ana Nutricionista', contact: '(11) 90000-0000', registration: 'CRN 12345',
    });
    expect(res.status).toBe(200);
    const body = await (await call('nutritionist', 'GET', '/nutritionist/settings')).json();
    expect(body.profile).toEqual({ name: 'Ana Nutricionista', contact: '(11) 90000-0000', registration: 'CRN 12345' });
  });

  it('nome obrigatório: vazio dá 422 e o nome anterior fica', async () => {
    const res = await call('nutritionist', 'PUT', '/nutritionist/settings/profile', { name: '   ' });
    expect(res.status).toBe(422);
    expect((await res.json()).errors.name).toBeDefined();
    const body = await (await call('nutritionist', 'GET', '/nutritionist/settings')).json();
    expect(body.profile.name).toBe('Ana Nutricionista');
  });

  it('texto com HTML (< ou >) é recusado no laudo e no perfil', async () => {
    const report = await call('nutritionist', 'PUT', '/nutritionist/settings/report', { header: '<b>Laudo</b>', signature: 'Ana' });
    expect(report.status).toBe(422);
    expect((await report.json()).errors.header).toBeDefined();
    const profile = await call('nutritionist', 'PUT', '/nutritionist/settings/profile', { name: 'Ana', contact: '<script>' });
    expect(profile.status).toBe(422);
  });

  it('campo desconhecido é recusado (nada é gravado)', async () => {
    const res = await call('nutritionist', 'PUT', '/nutritionist/settings/profile', { name: 'Outra', cpf: '000' });
    expect(res.status).toBe(422);
    expect((await res.json()).errors.cpf).toBeDefined();
    const body = await (await call('nutritionist', 'GET', '/nutritionist/settings')).json();
    expect(body.profile.name).toBe('Ana Nutricionista');
  });

  it('seção desconhecida responde 404', async () => {
    const res = await call('nutritionist', 'PUT', '/nutritionist/settings/financeiro', { x: 1 });
    expect(res.status).toBe(404);
  });

  it('mapeamento da balança: colunas gravadas, nome de campo fora da lista recusado', async () => {
    const ok = await call('nutritionist', 'PUT', '/nutritionist/settings/inbody', {
      columns: { test_date: 'Test Date / Time', weight: 'Weight' },
    });
    expect(ok.status).toBe(200);
    const body = await (await call('nutritionist', 'GET', '/nutritionist/settings')).json();
    expect(body.inbody.columns.weight).toBe('Weight');
    expect(body.inbody.columns.test_date).toBe('Test Date / Time');
    const bad = await call('nutritionist', 'PUT', '/nutritionist/settings/inbody', { columns: { peso_inventado: 'X' } });
    expect(bad.status).toBe(422);
  });

  it('avisos aceitam só sim ou não', async () => {
    const bad = await call('nutritionist', 'PUT', '/nutritionist/settings/notices', { assessment_due: 'sim' });
    expect(bad.status).toBe(422);
    const ok = await call('nutritionist', 'PUT', '/nutritionist/settings/notices', { assessment_due: false });
    expect(ok.status).toBe(200);
    const body = await (await call('nutritionist', 'GET', '/nutritionist/settings')).json();
    expect(body.notices).toEqual({ assessment_due: false, anamnesis_due: true, new_inbody_exam: true });
  });

  it('laudo válido (texto simples) é gravado', async () => {
    const res = await call('nutritionist', 'PUT', '/nutritionist/settings/report', {
      header: 'Avaliação nutricional', signature: 'Ana Nutricionista, CRN 12345',
    });
    expect(res.status).toBe(200);
    const body = await (await call('nutritionist', 'GET', '/nutritionist/settings')).json();
    expect(body.report.signature).toBe('Ana Nutricionista, CRN 12345');
  });
});

describe('isolamento e trilha', () => {
  it('outra nutricionista não vê nem altera as configurações desta', async () => {
    const other = await (await call('nutritionist2', 'GET', '/nutritionist/settings')).json();
    expect(other.profile.name).toBe('Nutri Bia');
    expect(other.report.signature).toBe('');
  });

  it('a trilha registra só os nomes dos campos, nunca o valor', () => {
    const row = db.prepare("SELECT target_type, target_id, detail FROM audit_log WHERE target_type = 'configuracao_nutricionista' ORDER BY id DESC LIMIT 1").get();
    expect(row.target_type).toBe('configuracao_nutricionista');
    expect(row.detail).toMatch(/^campos: /);
    expect(row.detail).not.toMatch(/Ana|CRN|Weight|Avaliação/);
  });
});
