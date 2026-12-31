// Busca de aluno da nutricionista (portal, F1, decisões D3 e D4 de 31/12/2026): por nome sem acento e sem
// maiúsculas, por código RM-XXXX e por telefone; no máximo 30 itens; só a nutricionista (403 para os outros, 401 sem
// sessão). Banco em memória; servidor em porta livre.
import http from 'node:http';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { openDb } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';
import { createStudent, updateStudent } from '../server/services/students.js';

const PASSWORD = 'Cafe-da-manha-2026';
const SEGREDO = 'NOTA-LIVRE-SECRETA-123';
let db;
let server;
let base;
const cookies = {};

async function buscar(role, query) {
  const headers = role ? { Cookie: cookies[role] } : {};
  return fetch(`${base}/api/nutritionist/students${query ?? ''}`, { headers });
}

const nomes = (body) => body.items.map((item) => item.name);

beforeAll(async () => {
  db = openDb(':memory:');
  auth.createUser(db, { username: 'rosa', password: PASSWORD, name: 'Rosa Maria' });
  auth.createUser(db, { username: 'nut', password: PASSWORD, name: 'Nutri Ana', roleCode: 'nutritionist' });
  auth.createUser(db, { username: 'allan', password: PASSWORD, name: 'Allan', roleCode: 'superuser' });
  for (const [role, username] of [['personal', 'rosa'], ['nutritionist', 'nut'], ['superuser', 'allan']]) {
    const { token } = auth.login(db, { username, password: PASSWORD, ip: '127.0.0.1' });
    cookies[role] = `rm_session=${token}`;
  }
  createStudent(db, { name: 'José Açaí', phone: '(11) 98765-4321', notes: SEGREDO });
  createStudent(db, { name: 'Ana Souza', phone: '11 3000-1111' });
  const angela = createStudent(db, { name: 'Ângela Maria', phone: '' });
  updateStudent(db, angela.id, { active: false });
  createStudent(db, { name: 'Bruno Lima', phone: '' });
  server = http.createServer(createApp(db));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
});

describe('acesso: só a nutricionista', () => {
  it('personal e superuser recebem 403 AUTH-306', async () => {
    for (const role of ['personal', 'superuser']) {
      const res = await buscar(role, '?q=ana');
      expect(res.status, role).toBe(403);
      expect((await res.json()).code).toBe('AUTH-306');
    }
  });

  it('sem sessão recebe 401', async () => {
    expect((await buscar(null, '?q=ana')).status).toBe(401);
  });
});

describe('lista sem termo e forma da resposta', () => {
  it('sem q, traz só os ativos, em ordem de nome, e só os campos de identificação', async () => {
    const res = await buscar('nutritionist');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(nomes(body)).toEqual(['Ana Souza', 'Bruno Lima', 'José Açaí']);
    expect(Object.keys(body.items[0]).sort()).toEqual(['active', 'birth_date', 'id', 'internal_code', 'name', 'phone']);
    expect(body.items[0].internal_code).toMatch(/^RM-\d{4}$/);
    expect(JSON.stringify(body)).not.toContain(SEGREDO);
  });

  it('q só com espaços conta como sem termo', async () => {
    expect(nomes(await (await buscar('nutritionist', '?q=%20%20')).json())).toEqual(['Ana Souza', 'Bruno Lima', 'José Açaí']);
  });
});

describe('busca por nome', () => {
  it('acha sem acento e sem diferença de maiúsculas', async () => {
    expect(nomes(await (await buscar('nutritionist', '?q=acai')).json())).toEqual(['José Açaí']);
    expect(nomes(await (await buscar('nutritionist', '?q=JOSE')).json())).toEqual(['José Açaí']);
    expect(nomes(await (await buscar('nutritionist', '?q=angela')).json())).toEqual(['Ângela Maria']);
  });

  it('inclui inativos quando há termo, com active false', async () => {
    const body = await (await buscar('nutritionist', '?q=angela')).json();
    expect(body.items[0].active).toBe(false);
  });

  it('um nome que começa com números não vira busca por telefone', async () => {
    expect((await (await buscar('nutritionist', '?q=11')).json()).items).toEqual([]);
  });
});

describe('busca por código RM', () => {
  it('RM-0002 e rm2 acham o mesmo aluno', async () => {
    expect(nomes(await (await buscar('nutritionist', '?q=RM-0002')).json())).toEqual(['Ana Souza']);
    expect(nomes(await (await buscar('nutritionist', '?q=rm2')).json())).toEqual(['Ana Souza']);
  });

  it('código que não existe não acha nada', async () => {
    expect((await (await buscar('nutritionist', '?q=RM-0099')).json()).items).toEqual([]);
  });

  it('o número sozinho não é código (não casa com telefone nem com código)', async () => {
    expect((await (await buscar('nutritionist', '?q=0002')).json()).items).toEqual([]);
  });
});

describe('busca por telefone', () => {
  it('acha pelos dígitos, com ou sem pontuação', async () => {
    expect(nomes(await (await buscar('nutritionist', '?q=98765')).json())).toEqual(['José Açaí']);
    expect(nomes(await (await buscar('nutritionist', `?q=${encodeURIComponent('(11) 98765-4321')}`)).json()))
      .toEqual(['José Açaí']);
  });
});

describe('limite e entrada inválida', () => {
  it('no máximo 30 itens, mesmo com mais alunos', async () => {
    for (let n = 1; n <= 35; n += 1) createStudent(db, { name: `Aluno ${String(n).padStart(2, '0')}` });
    const semTermo = await (await buscar('nutritionist')).json();
    expect(semTermo.items).toHaveLength(30);
    const comTermo = await (await buscar('nutritionist', '?q=aluno')).json();
    expect(comTermo.items).toHaveLength(30);
    expect(nomes(comTermo)[0]).toBe('Aluno 01');
  });

  it('q com 80 caracteres passa; com 81 responde 422', async () => {
    expect((await buscar('nutritionist', `?q=${'a'.repeat(80)}`)).status).toBe(200);
    const res = await buscar('nutritionist', `?q=${'a'.repeat(81)}`);
    expect(res.status).toBe(422);
  });

  it('q repetido (lista) responde 422, não erro do servidor', async () => {
    const res = await buscar('nutritionist', '?q=a&q=b');
    expect(res.status).toBe(422);
    expect((await res.json()).errors.q).toBeTruthy();
  });
});
