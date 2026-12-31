// Testes das regras de senha (item 2 do plano): tamanho, senhas comuns, senha igual ao usuário.
// Valem só ao criar ou trocar senha. Quem já tem senha curta continua entrando.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import * as auth from '../server/services/auth.js';
import { findPasswordProblem } from '../server/services/password-policy.js';

// Devolve o erro lançado pela função (ou null), para conferir status e campo.
function errorOf(fn) {
  try {
    fn();
  } catch (err) {
    return err;
  }
  return null;
}

let db;

beforeEach(() => {
  auth.clearRateLimit();
  db = openDb(':memory:');
});

describe('regras de senha (função pura)', () => {
  it('recusa senha com menos de 10 caracteres e aceita com exatamente 10', () => {
    expect(findPasswordProblem('cafe-mana', 'rosa')).toMatch(/pelo menos 10 caracteres/);
    expect(findPasswordProblem('Cafe-manha', 'rosa')).toBeNull();
  });

  it('aceita até 128 caracteres e recusa 129', () => {
    expect(findPasswordProblem('Ab#'.repeat(42) + 'Ab', 'rosa')).toBeNull();
    expect(findPasswordProblem('Ab#'.repeat(43), 'rosa')).toMatch(/no máximo 128 caracteres/);
  });

  it('recusa senhas comuns, inclusive em maiúsculas', () => {
    expect(findPasswordProblem('rosamaria123', 'rosa')).toMatch(/muito comum/);
    expect(findPasswordProblem('ROSAMARIA123', 'rosa')).toMatch(/muito comum/);
    expect(findPasswordProblem('1234567890', 'rosa')).toMatch(/muito comum/);
    expect(findPasswordProblem('password123', 'rosa')).toMatch(/muito comum/);
  });

  it('recusa variações óbvias: palavra-base com números no fim', () => {
    expect(findPasswordProblem('rosamaria2026', 'rosa')).toMatch(/muito comum/);
    expect(findPasswordProblem('senha98765', 'rosa')).toMatch(/muito comum/);
  });

  it('recusa senha igual ao nome de usuário, sem diferenciar maiúsculas', () => {
    expect(findPasswordProblem('Rosa.Maria2026', 'rosa.maria2026')).toMatch(/não pode ser igual ao nome de usuário/);
  });

  it('aceita uma senha forte e que não está na lista', () => {
    expect(findPasswordProblem('Cafe-da-manha-2026', 'rosa')).toBeNull();
  });
});

describe('regras aplicadas nos serviços de senha', () => {
  it('createUser recusa senha curta no campo password, com status 422', () => {
    const err = errorOf(() => auth.createUser(db, { username: 'nova', password: 'curta', name: 'Nova Conta' }));
    expect(err.status).toBe(422);
    expect(err.extra.errors.password).toMatch(/pelo menos 10 caracteres/);
  });

  it('createUser aceita senha forte e a conta entra normalmente', () => {
    auth.createUser(db, { username: 'nova', password: 'Cafe-da-manha-2026', name: 'Nova Conta' });
    const result = auth.login(db, { username: 'nova', password: 'Cafe-da-manha-2026' });
    expect(result.user.username).toBe('nova');
  });

  it('setUserPassword recusa senha comum', () => {
    auth.createUser(db, { username: 'nova', password: 'Cafe-da-manha-2026', name: 'Nova Conta' });
    const err = errorOf(() => auth.setUserPassword(db, 'nova', 'rosamaria123'));
    expect(err.status).toBe(422);
    expect(err.extra.errors.password).toMatch(/muito comum/);
  });

  it('changePassword recusa nova senha igual ao usuário, no campo new_password', () => {
    // Usuário com 10 caracteres: só assim a nova senha pode ser igual ao nome e passar do tamanho.
    auth.createUser(db, { username: 'rosa.maria', password: 'Cafe-da-manha-2026', name: 'Rosa Maria' });
    const { token, user } = auth.login(db, { username: 'rosa.maria', password: 'Cafe-da-manha-2026' });
    const { sessionId } = auth.authenticateSession(db, token);
    const err = errorOf(() => auth.changePassword(db, user.id, sessionId, {
      current_password: 'Cafe-da-manha-2026',
      new_password: 'Rosa.Maria',
    }));
    expect(err.extra.errors.new_password).toMatch(/não pode ser igual ao nome de usuário/);
    expect(err.status).toBe(422);
    expect(err.extra.errors.new_password).toBeDefined();
  });

  it('quem já tem senha curta continua entrando (a regra não vale no login)', () => {
    db.prepare('INSERT INTO users (username, name, role, password_hash) VALUES (?, ?, ?, ?)')
      .run('antiga', 'Conta Antiga', 'Personal Trainer', auth.hashPassword('curta1'));
    const result = auth.login(db, { username: 'antiga', password: 'curta1' });
    expect(result.user.username).toBe('antiga');
  });

});

describe('senha da conta inicial', () => {
  const savedEnv = process.env.AUTH_DEFAULT_PASSWORD;

  // Isola o ambiente: a máquina do desenvolvedor não pode mudar o resultado.
  beforeEach(() => {
    delete process.env.AUTH_DEFAULT_PASSWORD;
  });

  afterEach(() => {
    if (savedEnv === undefined) delete process.env.AUTH_DEFAULT_PASSWORD;
    else process.env.AUTH_DEFAULT_PASSWORD = savedEnv;
  });

  it('senha fraca informada é recusada com mensagem clara e nenhuma conta é criada', () => {
    const err = errorOf(() => auth.ensureDefaultUser(db, { password: 'rosamaria123' }));
    expect(err.status).toBe(422);
    expect(err.message).toMatch(/AUTH_DEFAULT_PASSWORD/);
    expect(err.extra.errors.password).toMatch(/muito comum/);
    expect(auth.listUsers(db)).toHaveLength(0);
  });

  it('sem senha informada, gera uma senha de 20 caracteres que passa na regra e permite login', () => {
    const result = auth.ensureDefaultUser(db);
    expect(result.created).toBe(true);
    expect(result.generatedPassword).toHaveLength(20);
    expect(findPasswordProblem(result.generatedPassword, 'rosa')).toBeNull();
    expect(auth.login(db, { username: 'rosa', password: result.generatedPassword }).user.username).toBe('rosa');
  });

  it('senha vazia no ambiente conta como não informada e gera uma', () => {
    process.env.AUTH_DEFAULT_PASSWORD = '';
    const result = auth.ensureDefaultUser(db);
    expect(result.generatedPassword).toHaveLength(20);
  });

  it('senha forte do ambiente é usada e não volta no retorno', () => {
    process.env.AUTH_DEFAULT_PASSWORD = 'Cafe-da-manha-2026';
    const result = auth.ensureDefaultUser(db);
    expect(result).toEqual({ created: true, username: 'rosa' });
    expect(auth.login(db, { username: 'rosa', password: 'Cafe-da-manha-2026' }).user.username).toBe('rosa');
  });
});
