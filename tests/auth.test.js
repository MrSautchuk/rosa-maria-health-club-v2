// Testes de autenticação, sessões HttpOnly, bloqueio de tentativas e rotas protegidas.
import http from 'node:http';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb, wipe } from '../server/db.js';
import { createApp } from '../server/app.js';
import * as auth from '../server/services/auth.js';
import { createStudent, getStudent } from '../server/services/students.js';

// Senha forte só para teste (passa na regra). A conta inicial recebe esta senha explicitamente.
const TEST_PASSWORD = 'Treino-Seguro-2026!';

let db;

beforeEach(() => {
  auth.clearRateLimit();
  db = openDb(':memory:');
});

describe('serviço de autenticação', () => {
  it('cria usuário genérico apenas quando não há usuários e é idempotente', () => {
    const first = auth.ensureDefaultUser(db, { password: TEST_PASSWORD });
    expect(first).toEqual({ created: true, username: 'rosa' });

    const second = auth.ensureDefaultUser(db, { password: TEST_PASSWORD });
    expect(second).toEqual({ created: false });

    const users = auth.listUsers(db);
    expect(users).toHaveLength(1);
    expect(users[0]).not.toHaveProperty('password_hash');
  });

  it('autentica usuário ativo (case-insensitive) e recusa senha errada, inexistente ou inativo', () => {
    auth.ensureDefaultUser(db, { password: TEST_PASSWORD });

    const ok = auth.login(db, { username: 'ROSA', password: TEST_PASSWORD, ip: '127.0.0.1' });
    expect(ok.token).toBeTruthy();
    expect(ok.user.username).toBe('rosa');

    const badPass = (() => {
      try { auth.login(db, { username: 'rosa', password: 'errada', ip: '127.0.0.1' }); } catch (e) { return e; }
    })();
    expect(badPass.status).toBe(401);
    expect(badPass.code).toBe('AUTH-302');

    const unknown = (() => {
      try { auth.login(db, { username: 'desconhecido', password: TEST_PASSWORD, ip: '127.0.0.1' }); } catch (e) { return e; }
    })();
    expect(unknown.status).toBe(401);
    expect(unknown.code).toBe('AUTH-302');

    auth.setUserActive(db, 'rosa', false);
    const inactive = (() => {
      try { auth.login(db, { username: 'rosa', password: TEST_PASSWORD, ip: '127.0.0.1' }); } catch (e) { return e; }
    })();
    expect(inactive.status).toBe(401);
    expect(inactive.code).toBe('AUTH-302');
  });

  it('bloqueia após 5 falhas seguidas (429)', () => {
    auth.ensureDefaultUser(db, { password: TEST_PASSWORD });
    for (let i = 0; i < 5; i++) {
      expect(() => auth.login(db, { username: 'rosa', password: 'errada', ip: '10.0.0.5' })).toThrow();
    }
    const err = (() => {
      try { auth.login(db, { username: 'rosa', password: TEST_PASSWORD, ip: '10.0.0.5' }); } catch (e) { return e; }
    })();
    expect(err.status).toBe(429);
    expect(err.extra.retry_after_seconds).toBeGreaterThan(0);
  });

  it('valida sessão, faz logout, troca senha revogando outras sessões e preserva usuários no wipe', () => {
    auth.ensureDefaultUser(db, { password: TEST_PASSWORD });
    const s1 = auth.login(db, { username: 'rosa', password: TEST_PASSWORD });
    const s2 = auth.login(db, { username: 'rosa', password: TEST_PASSWORD });

    const auth1 = auth.authenticateSession(db, s1.token);
    expect(auth1.user.username).toBe('rosa');

    auth.changePassword(db, auth1.user.id, auth1.sessionId, {
      current_password: TEST_PASSWORD,
      new_password: 'Novasenha-456',
    });

    // Sessão atual continua ativa; outra sessão foi revogada.
    expect(auth.authenticateSession(db, s1.token)).toBeTruthy();
    expect(auth.authenticateSession(db, s2.token)).toBeNull();

    auth.logout(db, s1.token);
    expect(auth.authenticateSession(db, s1.token)).toBeNull();

    // Nova sessão após wipe(db) (ex.: restaurar demonstração) mantém usuários intactos.
    const s3 = auth.login(db, { username: 'rosa', password: 'Novasenha-456' });
    wipe(db);
    expect(auth.listUsers(db)).toHaveLength(1);
    expect(auth.authenticateSession(db, s3.token)).toBeTruthy();
  });
});

describe('integração HTTP de autenticação', () => {
  let server;
  let baseUrl;

  beforeEach(async () => {
    auth.ensureDefaultUser(db, { password: TEST_PASSWORD });
    const app = createApp(db);
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  afterEach(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('exige login nas rotas da API, não expõe cadastro e mantém cookie HttpOnly', async () => {
    const dashUnauth = await fetch(`${baseUrl}/api/dashboard`);
    expect(dashUnauth.status).toBe(401);
    const dashErr = await dashUnauth.json();
    expect(dashErr.code).toBe('AUTH-301');

    const meUnauth = await fetch(`${baseUrl}/api/auth/me`);
    expect(meUnauth.status).toBe(200);
    expect(await meUnauth.json()).toEqual({ authenticated: false, user: null });

    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'hacker', password: 'password123' }),
    });
    expect(regRes.status).toBe(401);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'rosa', password: TEST_PASSWORD }),
    });
    expect(loginRes.status).toBe(200);
    const setCookie = loginRes.headers.get('set-cookie');
    expect(setCookie).toContain('rm_session=');
    expect(setCookie).toContain('HttpOnly');
    const cookie = setCookie.split(';')[0];

    const regAuthRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ username: 'hacker', password: 'password123' }),
    });
    // Rota fora da tabela de permissões: fechado por padrão, até para personal (antes era 404).
    expect(regAuthRes.status).toBe(403);

    const dashAuth = await fetch(`${baseUrl}/api/dashboard`, { headers: { Cookie: cookie } });
    expect(dashAuth.status).toBe(200);

    const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    expect(logoutRes.status).toBe(200);

    const dashAfterLogout = await fetch(`${baseUrl}/api/dashboard`, { headers: { Cookie: cookie } });
    expect(dashAfterLogout.status).toBe(401);
  });

  it('mantém /api/public/anamnesis acessível por token válido e protege /anamnesis-schema e /anamnesis-invite', async () => {
    const s = createStudent(db, { name: 'Carla Nogueira', phone: '(11) 98765-1002' });

    const schemaUnauth = await fetch(`${baseUrl}/api/anamnesis-schema`);
    expect(schemaUnauth.status).toBe(401);
    const inviteUnauth = await fetch(`${baseUrl}/api/students/${s.id}/anamnesis-invite`, { method: 'POST' });
    expect(inviteUnauth.status).toBe(401);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'rosa', password: TEST_PASSWORD }),
    });
    const cookie = loginRes.headers.get('set-cookie').split(';')[0];

    const inviteRes = await fetch(`${baseUrl}/api/students/${s.id}/anamnesis-invite`, {
      method: 'POST',
      headers: { Cookie: cookie },
    });
    expect(inviteRes.status).toBe(200);
    const invite = await inviteRes.json();
    expect(invite.path).toMatch(/^\/anamnese\//);

    // Aluno acessa e envia sem cookie de login da personal
    const pubGet = await fetch(`${baseUrl}/api/public/anamnesis/${invite.token}`);
    expect(pubGet.status).toBe(200);
    const pubPayload = await pubGet.json();
    expect(pubPayload.first_name).toBe('Carla');

    const pubPost = await fetch(`${baseUrl}/api/public/anamnesis/${invite.token}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        parq: { bone_joint: false },
        answers: { birth_date: '1993-08-20', goals: 'Condicionamento' },
        declaration_accepted: true,
      }),
    });
    expect(pubPost.status).toBe(200);
    expect(getStudent(db, s.id).anamnesis.goals).toBe('Condicionamento');

    const pubReplay = await fetch(`${baseUrl}/api/public/anamnesis/${invite.token}`);
    expect(pubReplay.status).toBe(410);
  });
});
