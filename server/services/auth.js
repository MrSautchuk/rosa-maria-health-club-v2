// Autenticação por usuário/senha (scrypt + timingSafeEqual) e sessões opacas
// com hash SHA-256. Sem cadastro público: contas criadas/gerenciadas pelo admin.
import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { nowIso } from '../db.js';
import { AppError, assertValid, notFound } from './errors.js';
import { findPasswordProblem } from './password-policy.js';
import { DEFAULT_ROLE_CODE, ROLE_CODES } from '../../shared/domain/permissions.js';
import { SESSION_TTL_MS } from '../../shared/domain/session.js';

const SCRYPT_OPTS = { N: 16384, r: 8, p: 1 };
const TOUCH_INTERVAL_MS = 5 * 60 * 1000;
const MAX_FAILS = 5;
const LOCK_WINDOW_MS = 15 * 60 * 1000;

const hashToken = (token) => createHash('sha256').update(String(token)).digest('hex');

export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(String(password), salt, 64, SCRYPT_OPTS);
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

export function verifyPassword(password, stored) {
  const [alg, salt, hashHex] = String(stored ?? '').split('$');
  if (alg !== 'scrypt' || !salt || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  if (expected.length === 0) return false;
  const actual = scryptSync(String(password), salt, expected.length, SCRYPT_OPTS);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

// Executado quando o usuário não existe para evitar enumeração por diferença de tempo.
const DUMMY_HASH = hashPassword('dummy-timing-guard-password');

const attempts = new Map();

export function clearRateLimit() {
  attempts.clear();
}

// A chave do limitador é "usuário|ip" (o '|' não aparece em nome de usuário). O painel do superuser
// usa estes dois helpers para ver quem está travado e destravar, sem mexer no resto do limitador.
const keysOfUser = (username) => {
  const prefix = `${String(username ?? '').trim().toLowerCase()}|`;
  return [...attempts.keys()].filter((key) => key.startsWith(prefix));
};

/** true se o usuário está travado por tentativas erradas agora (qualquer IP). */
export function isLoginLocked(username, now = Date.now()) {
  return keysOfUser(username).some((key) => {
    const entry = attempts.get(key);
    return entry.count >= MAX_FAILS && now < entry.resetAt;
  });
}

/** Limpa o limitador do usuário em todos os IPs (ação de desbloquear no painel). */
export function unlockLogin(username) {
  for (const key of keysOfUser(username)) attempts.delete(key);
}

function checkRateLimit(key, now = Date.now()) {
  const entry = attempts.get(key);
  if (!entry) return;
  if (now >= entry.resetAt) {
    attempts.delete(key);
    return;
  }
  if (entry.count >= MAX_FAILS) {
    const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    throw new AppError(429, 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.', {
      retry_after_seconds: retryAfter,
    });
  }
}

function recordFailure(key, now = Date.now()) {
  const entry = attempts.get(key);
  if (!entry || now >= entry.resetAt) {
    attempts.set(key, { count: 1, resetAt: now + LOCK_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

const sanitizeUser = (row) => ({
  id: row.id,
  username: row.username,
  name: row.name,
  role: row.role,
  role_code: row.role_code,
  must_change_password: row.must_change_password === 1,
});

function validateUsername(raw) {
  const username = String(raw ?? '').trim().toLowerCase();
  if (username.length < 3 || !/^[a-z0-9._-]+$/.test(username)) {
    assertValid({ username: 'Usuário deve ter ao menos 3 caracteres (letras, números, ".", "_" ou "-").' });
  }
  return username;
}

// Regras de senha em password-policy.js (RN de senha). Só para criar ou trocar senha.
function validatePassword(raw, username, field = 'password') {
  const pwd = String(raw ?? '');
  const problem = findPasswordProblem(pwd, username);
  if (problem) assertValid({ [field]: problem });
  return pwd;
}

export function listUsers(db) {
  return db.prepare('SELECT id, username, name, role, role_code, active, created_at, updated_at FROM users ORDER BY id').all();
}

// mustChangePassword: senha provisória, troca obrigatória no primeiro acesso (RN de primeiro acesso).
export function createUser(db, { username, password, name, role = 'Personal Trainer', roleCode = DEFAULT_ROLE_CODE, mustChangePassword = false }) {
  const cleanUser = validateUsername(username);
  const cleanPass = validatePassword(password, cleanUser);
  const cleanName = String(name ?? '').trim();
  if (!cleanName) assertValid({ name: 'Informe o nome completo.' });
  const cleanRole = String(role ?? 'Personal Trainer').trim() || 'Personal Trainer';
  if (!ROLE_CODES.includes(roleCode)) assertValid({ role_code: 'Papel inválido: use personal, nutritionist ou superuser.' });

  const exists = db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE').get(cleanUser);
  if (exists) throw new AppError(409, 'Já existe um usuário com este login.');

  const { lastInsertRowid } = db.prepare(`
    INSERT INTO users (username, name, role, role_code, password_hash, must_change_password)
    VALUES (?, ?, ?, ?, ?, ?)`)
    .run(cleanUser, cleanName, cleanRole, roleCode, hashPassword(cleanPass), mustChangePassword ? 1 : 0);
  return db.prepare('SELECT id, username, name, role, role_code, active, created_at FROM users WHERE id = ?').get(Number(lastInsertRowid));
}

// mustChange: true (padrão) obriga a troca no próximo acesso; false (--keep) mantém a senha como está.
export function setUserPassword(db, username, newPassword, { mustChange = true } = {}) {
  const cleanUser = String(username ?? '').trim().toLowerCase();
  const cleanPass = validatePassword(newPassword, cleanUser);
  const user = db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE').get(cleanUser);
  if (!user) throw notFound('Usuário');
  const now = nowIso();
  db.prepare('UPDATE users SET password_hash = ?, must_change_password = ?, updated_at = ? WHERE id = ?')
    .run(hashPassword(cleanPass), mustChange ? 1 : 0, now, user.id);
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now, user.id);
  return { ok: true };
}

export function setUserActive(db, username, active) {
  const cleanUser = String(username ?? '').trim().toLowerCase();
  const user = db.prepare('SELECT id FROM users WHERE username = ? COLLATE NOCASE').get(cleanUser);
  if (!user) throw notFound('Usuário');
  const now = nowIso();
  db.prepare('UPDATE users SET active = ?, updated_at = ? WHERE id = ?').run(active ? 1 : 0, now, user.id);
  if (!active) db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now, user.id);
  return { ok: true };
}

// Alfabeto da senha gerada: sem 0/O, 1/l/I, para a Rosa copiar do terminal sem confundir.
const INITIAL_PASSWORD_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
const INITIAL_PASSWORD_LENGTH = 20;

// randomInt (e não resto de byte) porque o alfabeto não tem tamanho potência de 2: sem viés.
function generateInitialPassword() {
  let password = '';
  for (let i = 0; i < INITIAL_PASSWORD_LENGTH; i += 1) {
    password += INITIAL_PASSWORD_ALPHABET[randomInt(INITIAL_PASSWORD_ALPHABET.length)];
  }
  return password;
}

/**
 * Cria a conta inicial só quando não existe nenhuma conta no banco.
 * A senha vem de AUTH_DEFAULT_PASSWORD (ou overrides.password) e passa pela regra de senha.
 * Sem senha informada, gera uma e devolve em generatedPassword, para o start imprimir UMA vez.
 * Nunca grava a senha em arquivo ou log.
 */
export function ensureDefaultUser(db, overrides = {}) {
  const count = db.prepare('SELECT COUNT(*) AS n FROM users').get().n;
  if (count > 0) return { created: false };

  const username = overrides.username ?? process.env.AUTH_DEFAULT_USER ?? 'rosa';
  const name = overrides.name ?? process.env.AUTH_DEFAULT_NAME ?? 'Rosa Maria';
  const role = overrides.role ?? 'Personal Trainer';
  // Vazio conta como "não informada" (ex.: AUTH_DEFAULT_PASSWORD= no arquivo de configuração).
  const givenPassword = overrides.password || process.env.AUTH_DEFAULT_PASSWORD || '';
  const password = givenPassword || generateInitialPassword();
  // Senha gerada ou do ambiente (AUTH_DEFAULT_PASSWORD) é provisória: a Rosa troca no primeiro acesso.
  // Senha passada por código (overrides, usada em testes e seed) não obriga a troca.
  const mustChangePassword = !overrides.password;

  const problem = findPasswordProblem(password, username);
  if (problem) {
    throw new AppError(422, `Senha da conta inicial recusada (AUTH_DEFAULT_PASSWORD): ${problem}`, {
      errors: { password: problem },
    });
  }

  const created = createUser(db, { username, password, name, role, mustChangePassword });
  return givenPassword
    ? { created: true, username: created.username }
    : { created: true, username: created.username, generatedPassword: password };
}

export function login(db, { username, password, ip = '' }) {
  const userKey = String(username ?? '').trim().toLowerCase();
  const rateKey = `${userKey}|${ip}`;
  checkRateLimit(rateKey);

  const row = userKey
    ? db.prepare('SELECT * FROM users WHERE username = ? COLLATE NOCASE').get(userKey)
    : null;

  // Falha na própria conferência (não é senha errada): AUTH-901, com a causa preservada para o log.
  let passwordValid;
  try {
    passwordValid = verifyPassword(String(password ?? ''), row ? row.password_hash : DUMMY_HASH);
  } catch (cause) {
    const failure = new AppError(500, 'Não deu para entrar agora.', { code: 'AUTH-901' });
    failure.cause = cause;
    throw failure;
  }
  if (!row || row.active !== 1 || !passwordValid) {
    recordFailure(rateKey);
    throw new AppError(401, 'Usuário ou senha inválidos.', { code: 'AUTH-302' });
  }

  attempts.delete(rateKey);
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  db.prepare('INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)').run(row.id, hashToken(token), expiresAt);
  return { token, user: sanitizeUser(row) };
}

export function authenticateSession(db, token) {
  if (!token) return null;
  const row = db.prepare(`
    SELECT s.id AS session_id, s.last_seen_at, s.expires_at, s.revoked_at,
           u.id AS user_id, u.username, u.name, u.role, u.role_code, u.active, u.must_change_password
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?`).get(hashToken(token));

  const now = nowIso();
  if (!row || row.revoked_at || row.active !== 1 || row.expires_at <= now) return null;

  if (Date.now() - Date.parse(row.last_seen_at) > TOUCH_INTERVAL_MS) {
    db.prepare('UPDATE sessions SET last_seen_at = ? WHERE id = ?').run(now, row.session_id);
  }
  return {
    sessionId: row.session_id,
    user: {
      id: row.user_id,
      username: row.username,
      name: row.name,
      role: row.role,
      role_code: row.role_code,
      must_change_password: row.must_change_password === 1,
    },
  };
}

export function logout(db, token) {
  if (!token) return;
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL').run(nowIso(), hashToken(token));
}

export function changePassword(db, userId, currentSessionId, { current_password, new_password }) {
  const row = db.prepare('SELECT id, username, password_hash FROM users WHERE id = ?').get(userId);
  if (!row) throw notFound('Usuário');
  if (!verifyPassword(String(current_password ?? ''), row.password_hash)) {
    throw new AppError(401, 'Senha atual incorreta.', {
      code: 'AUTH-302',
      errors: { current_password: 'Senha atual incorreta.' },
    });
  }
  const cleanNew = validatePassword(new_password, row.username, 'new_password');
  // A nova senha tem de ser diferente da atual (confere com o hash guardado, sem guardar nada em claro).
  if (verifyPassword(cleanNew, row.password_hash)) {
    assertValid({ new_password: 'A nova senha deve ser diferente da atual.' });
  }
  const now = nowIso();
  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0, updated_at = ? WHERE id = ?')
    .run(hashPassword(cleanNew), now, row.id);
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL').run(now, row.id, currentSessionId);
  return { ok: true };
}
