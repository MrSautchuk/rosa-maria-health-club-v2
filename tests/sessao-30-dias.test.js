// Acesso por senha vale 30 dias desde o login (sem renovar com o uso). Constante única em shared/domain/session.js.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { openDb } from '../server/db.js';
import * as auth from '../server/services/auth.js';
import { writeSessionCookie, SESSION_COOKIE } from '../server/middleware/require-auth.js';
import { SESSION_DURATION_DAYS, SESSION_TTL_MS } from '../shared/domain/session.js';
import { registerDevice } from '../server/services/devices.js';

// Senha forte só para teste (passa na regra).
const TEST_PASSWORD = 'Treino-Seguro-2026!';
const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

let db;

beforeEach(() => {
  auth.clearRateLimit();
  db = openDb(':memory:');
  auth.ensureDefaultUser(db, { password: TEST_PASSWORD });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('constante única da duração', () => {
  it('são 30 dias e a duração em milissegundos sai dela', () => {
    expect(SESSION_DURATION_DAYS).toBe(30);
    expect(SESSION_TTL_MS).toBe(30 * DAY_MS);
  });
});

describe('sessão criada no login', () => {
  it('expira exatamente 30 dias depois do login, no banco', () => {
    const start = new Date('2026-12-21T10:00:00.000Z');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(start);

    const { token } = auth.login(db, { username: 'rosa', password: TEST_PASSWORD, ip: '127.0.0.1' });
    const row = db.prepare('SELECT created_at, expires_at FROM sessions').get();

    expect(Date.parse(row.expires_at) - start.getTime()).toBe(SESSION_TTL_MS);
    expect(token).toBeTruthy();
  });

  it('o cookie rm_session tem maxAge igual à mesma constante', () => {
    const captured = [];
    const res = { cookie: (name, value, opts) => captured.push({ name, value, opts }) };
    const req = { headers: {}, socket: {} };

    writeSessionCookie(req, res, 'token-de-teste');

    expect(captured).toHaveLength(1);
    expect(captured[0].name).toBe(SESSION_COOKIE);
    expect(captured[0].opts.maxAge).toBe(SESSION_TTL_MS);
  });

  it('a sessão continua válida no 30º dia (menos um minuto) e vence no 31º', () => {
    const start = new Date('2026-12-21T10:00:00.000Z');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(start);
    const { token } = auth.login(db, { username: 'rosa', password: TEST_PASSWORD, ip: '127.0.0.1' });

    vi.setSystemTime(start.getTime() + SESSION_TTL_MS - MINUTE_MS);
    expect(auth.authenticateSession(db, token)).not.toBeNull();

    vi.setSystemTime(start.getTime() + 31 * DAY_MS);
    expect(auth.authenticateSession(db, token)).toBeNull();
  });

  it('uso não renova a sessão: o uso no 29º dia não empurra o vencimento', () => {
    const start = new Date('2026-12-21T10:00:00.000Z');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(start);
    const { token } = auth.login(db, { username: 'rosa', password: TEST_PASSWORD, ip: '127.0.0.1' });
    const before = db.prepare('SELECT expires_at FROM sessions').get().expires_at;

    vi.setSystemTime(start.getTime() + 29 * DAY_MS);
    expect(auth.authenticateSession(db, token)).not.toBeNull();

    expect(db.prepare('SELECT expires_at FROM sessions').get().expires_at).toBe(before);
  });
});

describe('token do aparelho não usa a duração de sessão', () => {
  it('a tabela de aparelhos não tem data de vencimento e o token só morre por revogação', () => {
    const columns = db.prepare('PRAGMA table_info(devices)').all().map((c) => c.name);
    expect(columns).not.toContain('expires_at');

    const device = registerDevice(db, { platform: 'android' });
    const row = db.prepare('SELECT revoked_at FROM devices WHERE id = ?').get(device.device_id);
    expect(row.revoked_at).toBeNull();
  });
});
