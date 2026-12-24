// Limites de tentativas do login (A1, M2, B2): teto de tamanho antes do scrypt, contador por conta e por IP,
// bloqueio que expira sozinho em 15 min e destrava pelo painel. Tempo falso só na data (Date), sem timers.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { openDb } from '../server/db.js';
import * as auth from '../server/services/auth.js';

const PASSWORD = 'Treino-Seguro-2026!';
const WRONG = 'senha-errada-2026';
const MINUTE = 60 * 1000;
let db;

const errorOf = (fn) => {
  try {
    fn();
  } catch (err) {
    return err;
  }
  return null;
};
const loginFrom = (ip, username = 'rosa', password = PASSWORD) => auth.login(db, { username, password, ip });
// Uma falha por IP diferente (o teto usuário+IP é 5; a conta conta sem olhar o IP).
const failFromMany = (prefix, count, username = 'rosa') => {
  for (let i = 0; i < count; i += 1) errorOf(() => loginFrom(`${prefix}.${i + 1}`, username, WRONG));
};
// Muitas falhas do mesmo IP: só o contador usuário+IP (5) e o do IP (60) contam.
const failFrom = (ip, count, username = 'rosa') => {
  for (let i = 0; i < count; i += 1) errorOf(() => loginFrom(ip, username, WRONG));
};
const advance = (ms) => vi.setSystemTime(Date.now() + ms);

beforeEach(() => {
  auth.clearRateLimit();
  db = openDb(':memory:');
  auth.ensureDefaultUser(db, { password: PASSWORD });
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-24T12:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('A1: teto de tamanho antes do scrypt', () => {
  it('usuário vazio ou com mais de 64 caracteres: 401 AUTH-302 (mesma resposta de senha errada)', () => {
    for (const username of ['', '   ', 'a'.repeat(65)]) {
      const err = errorOf(() => loginFrom('10.1.0.1', username, PASSWORD));
      expect(err.status).toBe(401);
      expect(err.code).toBe('AUTH-302');
      expect(err.message).toBe('Usuário ou senha inválidos.');
    }
  });

  it('senha com mais de 128 caracteres: 401 AUTH-302', () => {
    const err = errorOf(() => loginFrom('10.1.0.1', 'rosa', 'x'.repeat(129)));
    expect(err.status).toBe(401);
    expect(err.code).toBe('AUTH-302');
  });

  it('entradas enormes não contam como falha: a conta e o IP seguem livres', () => {
    for (let i = 0; i < 300; i += 1) errorOf(() => loginFrom('10.1.0.2', 'u'.repeat(60_000), WRONG));
    expect(loginFrom('10.1.0.2').user.username).toBe('rosa');
  });
});

describe('M2: contador por conta, independente do IP', () => {
  it('15 falhas vindas de IPs diferentes travam a conta para qualquer IP (429)', () => {
    failFromMany('10.2.0', 15);
    const err = errorOf(() => loginFrom('10.2.9.9'));
    expect(err.status).toBe(429);
    expect(err.extra.retry_after_seconds).toBeGreaterThan(0);
    expect(auth.isLoginLocked('rosa')).toBe(true);
  });

  it('o bloqueio da conta expira sozinho depois de 15 minutos', () => {
    failFromMany('10.3.0', 15);
    expect(errorOf(() => loginFrom('10.3.0.2')).status).toBe(429);
    advance(15 * MINUTE + 1000);
    expect(loginFrom('10.3.0.2').user.username).toBe('rosa');
    expect(auth.isLoginLocked('rosa')).toBe(false);
  });

  it('tentativa bloqueada não renova o prazo do bloqueio', () => {
    failFromMany('10.3.1', 15);
    advance(10 * MINUTE);
    expect(errorOf(() => loginFrom('10.3.1.1')).status).toBe(429);
    advance(6 * MINUTE);
    expect(loginFrom('10.3.1.1').user.username).toBe('rosa');
  });

  it('o superuser destrava a conta pelo painel (unlockLogin)', () => {
    failFromMany('10.4.0', 15);
    expect(auth.isLoginLocked('rosa')).toBe(true);
    auth.unlockLogin('rosa');
    expect(auth.isLoginLocked('rosa')).toBe(false);
    expect(loginFrom('10.4.0.2').user.username).toBe('rosa');
  });

  it('login certo zera o contador da conta: 14 falhas, acerto, 14 falhas não travam', () => {
    failFromMany('10.5.0', 14);
    expect(loginFrom('10.5.1.1').user.username).toBe('rosa');
    failFromMany('10.5.2', 14);
    expect(loginFrom('10.5.0.3').user.username).toBe('rosa');
  });

  it('o usuário inexistente também conta: 429 aparece no mesmo ponto para qualquer nome', () => {
    failFromMany('10.6.0', 15, 'nao-existe');
    expect(errorOf(() => loginFrom('10.6.9.9', 'nao-existe', PASSWORD)).status).toBe(429);
  });
});

describe('M2: teto por IP (todas as tentativas do mesmo IP)', () => {
  it('acertos também contam no IP: 60 logins certos seguidos e o 61º é recusado', () => {
    for (let i = 0; i < 60; i += 1) expect(loginFrom('10.7.1.1').user.username).toBe('rosa');
    expect(errorOf(() => loginFrom('10.7.1.1')).status).toBe(429);
    expect(loginFrom('10.7.1.2').user.username).toBe('rosa');
  });

  it('muitas contas erradas do mesmo IP travam o IP, inclusive para a conta certa', () => {
    for (let i = 0; i < 60; i += 1) failFrom('10.7.0.1', 1, `conta${i}`);
    expect(errorOf(() => loginFrom('10.7.0.1')).status).toBe(429);
    expect(loginFrom('10.7.0.2').user.username).toBe('rosa');
  });
});

describe('B2: troca de senha com senha atual errada', () => {
  it('senha atual com mais de 128 caracteres: 401 AUTH-302, sem conferir o scrypt', () => {
    const { token } = loginFrom('10.8.1.1');
    const session = auth.authenticateSession(db, token);
    const err = errorOf(() => auth.changePassword(db, session.user.id, session.sessionId, {
      current_password: 'x'.repeat(200),
      new_password: 'Nova-Senha-Forte-2026!',
    }));
    expect(err.status).toBe(401);
    expect(err.code).toBe('AUTH-302');
  });

  it('15 erros seguidos da senha atual travam a troca (429), inclusive com a senha certa', () => {
    const { token } = loginFrom('10.8.0.1');
    const session = auth.authenticateSession(db, token);
    const trocar = (current) => auth.changePassword(db, session.user.id, session.sessionId, {
      current_password: current,
      new_password: 'Nova-Senha-Forte-2026!',
    });
    for (let i = 0; i < 15; i += 1) {
      const err = errorOf(() => trocar(WRONG));
      expect(err.status).toBe(401);
      expect(err.code).toBe('AUTH-302');
    }
    expect(errorOf(() => trocar(PASSWORD)).status).toBe(429);
    advance(15 * MINUTE + 1000);
    expect(trocar(PASSWORD).ok).toBe(true);
  });
});
