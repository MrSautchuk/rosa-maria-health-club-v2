// Código AUTH-901 (falha inesperada ao conferir o login): o servidor devolve 500 com este código, sem
// virar senha errada. AUTH-302 (senha errada) e 429 seguem como antes. Testes novos, card #26.
import { describe, it, expect, beforeEach } from 'vitest';
import * as auth from '../server/services/auth.js';
import { AppError } from '../server/services/errors.js';
import { getErrorCode } from '../shared/domain/error-codes.js';

const PASSWORD = 'cafe-da-manha-2026';

// Banco de faz de conta: a consulta de usuário devolve a linha dada.
const dbReturning = (row) => ({
  prepare: () => ({ get: () => row, run: () => ({ changes: 0 }), all: () => [] }),
});

function attempt(db, password) {
  try {
    auth.login(db, { username: 'rosa', password, ip: '127.0.0.1' });
    return null;
  } catch (err) {
    return err;
  }
}

describe('login: falha inesperada na conferência vira AUTH-901', () => {
  beforeEach(() => auth.clearRateLimit());

  it('erro dentro da conferência: 500 com AUTH-901, mensagem do catálogo e causa preservada', () => {
    const cause = new Error('falha interna de teste');
    const row = {
      id: 1, username: 'rosa', active: 1,
      get password_hash() { throw cause; },
    };
    const err = attempt(dbReturning(row), PASSWORD);
    expect(err).toBeInstanceOf(AppError);
    expect(err.status).toBe(500);
    expect(err.code).toBe('AUTH-901');
    expect(err.message).toBe(getErrorCode('AUTH-901').message);
    expect(err.cause).toBe(cause);
  });

  it('o corpo da resposta leva o código (AppError.extra), sem a causa', () => {
    const row = { id: 1, username: 'rosa', active: 1, get password_hash() { throw new Error('x'); } };
    const err = attempt(dbReturning(row), PASSWORD);
    expect(JSON.parse(JSON.stringify({ error: err.message, ...err.extra }))).toEqual({
      error: 'Não deu para entrar agora.', code: 'AUTH-901',
    });
  });

  it('senha errada continua 401 com AUTH-302', () => {
    const row = { id: 1, username: 'rosa', active: 1, password_hash: auth.hashPassword(PASSWORD) };
    const err = attempt(dbReturning(row), 'outra-senha-2026');
    expect(err.status).toBe(401);
    expect(err.code).toBe('AUTH-302');
  });

  it('senha certa com conta ativa continua entrando', () => {
    const row = { id: 1, username: 'rosa', active: 1, password_hash: auth.hashPassword(PASSWORD), role: 'personal', role_code: 'personal' };
    const db = {
      prepare: (sql) => ({
        get: () => (sql.includes('FROM users') ? row : null),
        run: () => ({ changes: 1, lastInsertRowid: 1 }),
      }),
    };
    const out = auth.login(db, { username: 'rosa', password: PASSWORD, ip: '127.0.0.1' });
    expect(typeof out.token).toBe('string');
  });
});
