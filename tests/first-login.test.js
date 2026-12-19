// Testes da troca de senha no primeiro acesso (decisão de 17/12/2026): a migração não tranca quem já
// existe; a senha provisória bloqueia a API (AUTH-307) exceto a troca de senha; a troca zera a flag;
// a senha nova não pode ser igual à atual; a conta inicial nasce com a flag.
import http from 'node:http';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { migrate } from '../server/migrations.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';
import { isFirstLoginRoute } from '../shared/domain/permissions.js';

const TEMP_PASSWORD = 'Provisoria-2026!';
const NEW_PASSWORD = 'Nova-Senha-Forte-2026';
const USER = 'rosa';

let db;

// Lê a flag direto do banco (listUsers não a expõe).
const flagOf = (username) => db.prepare('SELECT must_change_password AS flag FROM users WHERE username = ?')
  .get(username).flag;

beforeEach(() => {
  auth.clearRateLimit();
  db = openDb(':memory:');
});

describe('migração must_change_password', () => {
  it('usuário que já existia fica com a flag em 0 (não tranca ninguém)', () => {
    // Simula o banco de antes da migração: sem a coluna, com a conta da Rosa já cadastrada.
    db.exec('ALTER TABLE users DROP COLUMN must_change_password');
    db.prepare('INSERT INTO users (username, name, role, password_hash) VALUES (?, ?, ?, ?)')
      .run(USER, 'Rosa Maria', 'Personal Trainer', auth.hashPassword(TEMP_PASSWORD));

    migrate(db);
    expect(flagOf(USER)).toBe(0);

    const logged = auth.login(db, { username: USER, password: TEMP_PASSWORD });
    expect(logged.user.must_change_password).toBe(false);
  });

  it('rodar a migração de novo não muda nada (idempotente)', () => {
    auth.createUser(db, { username: USER, password: TEMP_PASSWORD, name: 'Rosa Maria', mustChangePassword: true });
    expect(() => migrate(db)).not.toThrow();
    expect(flagOf(USER)).toBe(1);
  });
});

describe('conta inicial nasce com a flag', () => {
  // Guarda e restaura a variável de ambiente, para o teste não vazar para os outros.
  function withEnvPassword(value, fn) {
    const before = process.env.AUTH_DEFAULT_PASSWORD;
    if (value === undefined) delete process.env.AUTH_DEFAULT_PASSWORD;
    else process.env.AUTH_DEFAULT_PASSWORD = value;
    try {
      fn();
    } finally {
      if (before === undefined) delete process.env.AUTH_DEFAULT_PASSWORD;
      else process.env.AUTH_DEFAULT_PASSWORD = before;
    }
  }

  it('senha gerada automaticamente: flag = 1', () => {
    withEnvPassword(undefined, () => {
      const result = auth.ensureDefaultUser(db);
      expect(result.generatedPassword).toBeTruthy();
      expect(flagOf(USER)).toBe(1);
    });
  });

  it('senha vinda de AUTH_DEFAULT_PASSWORD: flag = 1', () => {
    withEnvPassword(TEMP_PASSWORD, () => {
      auth.ensureDefaultUser(db);
      expect(flagOf(USER)).toBe(1);
    });
  });

  it('senha passada pelo código (uso em testes e seed): flag = 0', () => {
    auth.ensureDefaultUser(db, { password: TEMP_PASSWORD });
    expect(flagOf(USER)).toBe(0);
  });
});

describe('caminho da rota no primeiro acesso', () => {
  it('libera só a troca de senha, sem variação de método ou caminho', () => {
    expect(isFirstLoginRoute('POST', '/auth/change-password')).toBe(true);
    expect(isFirstLoginRoute('POST', '/Auth/Change-Password/')).toBe(true);
    expect(isFirstLoginRoute('GET', '/auth/change-password')).toBe(false);
    expect(isFirstLoginRoute('POST', '/students')).toBe(false);
    expect(isFirstLoginRoute('POST', '/auth%2fchange-password')).toBe(false);
    expect(isFirstLoginRoute('POST', '/auth/%zz')).toBe(false);
  });
});

describe('API com senha provisória (HTTP)', () => {
  let server;
  let baseUrl;
  let cookie;

  // Entra com a conta provisória e devolve o cookie de sessão.
  async function loginAs(username, password) {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    return { res, cookie: res.headers.get('set-cookie')?.split(';')[0] };
  }

  const changePassword = (current, next, sessionCookie = cookie, path = '/api/auth/change-password') => fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: sessionCookie },
    body: JSON.stringify({ current_password: current, new_password: next }),
  });

  beforeEach(async () => {
    auth.createUser(db, { username: USER, password: TEMP_PASSWORD, name: 'Rosa Maria', mustChangePassword: true });
    server = http.createServer(createApp(db));
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
    ({ cookie } = await loginAs(USER, TEMP_PASSWORD));
  });

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('login e /auth/me informam must_change_password = true', async () => {
    const me = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: cookie } });
    const body = await me.json();
    expect(body.authenticated).toBe(true);
    expect(body.user.must_change_password).toBe(true);
  });

  it('bloqueia outras rotas com 403 AUTH-307, inclusive caminhos que não existem', async () => {
    const dash = await fetch(`${baseUrl}/api/dashboard`, { headers: { Cookie: cookie } });
    expect(dash.status).toBe(403);
    expect((await dash.json()).code).toBe('AUTH-307');

    const unknown = await fetch(`${baseUrl}/api/nao-existe`, { headers: { Cookie: cookie } });
    expect(unknown.status).toBe(403);
    expect((await unknown.json()).code).toBe('AUTH-307');
  });

  it('permite sair (logout) e ler a sessão (/auth/me)', async () => {
    const me = await fetch(`${baseUrl}/api/auth/me`, { headers: { Cookie: cookie } });
    expect(me.status).toBe(200);

    const logout = await fetch(`${baseUrl}/api/auth/logout`, { method: 'POST', headers: { Cookie: cookie } });
    expect(logout.status).toBe(200);
  });

  it('a troca de senha zera a flag e mantém a sessão atual', async () => {
    const changed = await changePassword(TEMP_PASSWORD, NEW_PASSWORD);
    expect(changed.status).toBe(200);
    expect(flagOf(USER)).toBe(0);

    const dash = await fetch(`${baseUrl}/api/dashboard`, { headers: { Cookie: cookie } });
    expect(dash.status).toBe(200);
  });

  it('senha nova igual à atual é recusada (422) e a flag continua 1', async () => {
    const res = await changePassword(TEMP_PASSWORD, TEMP_PASSWORD);
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.errors.new_password).toBe('A nova senha deve ser diferente da atual.');
    expect(flagOf(USER)).toBe(1);
  });

  it('senha nova que não passa na regra de senha é recusada e a flag continua 1', async () => {
    const res = await changePassword(TEMP_PASSWORD, 'curta');
    expect(res.status).toBe(422);
    expect(flagOf(USER)).toBe(1);
  });
});
