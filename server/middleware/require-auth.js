// Middleware e leitura/escrita do cookie HttpOnly de sessão (rm_session).
import { authenticateSession } from '../services/auth.js';
import { AppError } from '../services/errors.js';

export const SESSION_COOKIE = 'rm_session';
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export function readSessionCookie(req) {
  const pairs = String(req.headers.cookie ?? '').split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const name = pair.slice(0, idx).trim();
    if (name !== SESSION_COOKIE) continue;
    try {
      return decodeURIComponent(pair.slice(idx + 1).trim()) || null;
    } catch {
      return null;
    }
  }
  return null;
}

const isHttps = (req) => Boolean(req.secure || req.socket?.encrypted || req.headers['x-forwarded-proto'] === 'https');

const cookieOptions = (req) => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: isHttps(req),
  path: '/',
});

export function writeSessionCookie(req, res, token) {
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions(req), maxAge: SESSION_MAX_AGE_MS });
}

export function clearSessionCookie(req, res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions(req));
}

export function requireAuth(db) {
  return (req, res, next) => {
    const token = readSessionCookie(req);
    const auth = authenticateSession(db, token);
    if (!auth) {
      if (token) clearSessionCookie(req, res);
      throw new AppError(401, 'Faça login para continuar.', { code: 'AUTH-301' });
    }
    req.user = auth.user;
    req.sessionId = auth.sessionId;
    next();
  };
}
