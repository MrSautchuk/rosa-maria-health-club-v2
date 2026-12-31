// Limitador de tentativas de login (em memória). Três contadores, cada um com seu teto:
// usuário+IP (o de antes), conta (qualquer IP) e IP (qualquer conta). Toda tentativa conta no IP;
// falha conta também na conta e no usuário+IP; sucesso zera usuário+IP e conta. O bloqueio expira
// sozinho (15 min); o superuser destrava no painel.
import { AppError } from './errors.js';

const WINDOW_MS = 15 * 60 * 1000;
const PAIR_MAX_FAILS = 5;
// Acima de 5 de propósito: um único IP errando não tranca a conta sozinho (só o usuário+IP).
const ACCOUNT_MAX_FAILS = 15;
// Teto por IP: pega quem troca de conta a cada tentativa.
const IP_MAX_FAILS = 60;
const SWEEP_EVERY_MS = 60 * 1000;

const pairs = new Map();
const accounts = new Map();
const ips = new Map();
let lastSweep = 0;

/** Limpa os três contadores (usado nos testes e pelo painel, via unlockLogin). */
export function clearRateLimit() {
  pairs.clear();
  accounts.clear();
  ips.clear();
}

// Tira da memória o que já venceu. Roda no máximo uma vez por minuto, dentro das próprias chamadas.
function sweepExpired(now) {
  if (now - lastSweep < SWEEP_EVERY_MS) return;
  lastSweep = now;
  for (const store of [pairs, accounts, ips]) {
    for (const [key, entry] of store) {
      if (now >= entry.resetAt) store.delete(key);
    }
  }
}

const pairKey = (username, ip) => `${username}|${ip}`;

// Devolve o tempo que falta do bloqueio (segundos), ou 0 se o contador não está travado agora.
function secondsLeft(store, key, max, now) {
  const entry = store.get(key);
  if (!entry || entry.count < max || now >= entry.resetAt) return 0;
  return Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
}

// Contadores que valem para checar a tentativa: conta, usuário+IP e IP. IP vazio = desconhecido: pula.
function countersFor(username, ip) {
  const list = [[accounts, username, ACCOUNT_MAX_FAILS]];
  if (ip) list.push([pairs, pairKey(username, ip), PAIR_MAX_FAILS], [ips, ip, IP_MAX_FAILS]);
  return list;
}

// Contadores que sobem quando a senha está errada (o IP sobe em toda tentativa, ver recordLoginAttempt).
function failureCounters(username, ip) {
  const list = [[accounts, username]];
  if (ip) list.push([pairs, pairKey(username, ip)]);
  return list;
}

/** Recusa (429) se algum contador da tentativa está travado. Não renova o prazo do bloqueio. */
export function assertNotBlocked(username, ip = '', now = Date.now()) {
  sweepExpired(now);
  const waits = countersFor(username, ip).map(([store, key, max]) => secondsLeft(store, key, max, now));
  const retryAfter = Math.max(0, ...waits);
  // Mesma mensagem e status de antes (429, sem código do catálogo).
  if (retryAfter > 0) {
    throw new AppError(429, 'Muitas tentativas seguidas. Aguarde alguns instantes e tente novamente.', {
      retry_after_seconds: retryAfter,
    });
  }
}

function bump(store, key, now) {
  const entry = store.get(key);
  if (!entry || now >= entry.resetAt) store.set(key, { count: 1, resetAt: now + WINDOW_MS });
  else entry.count += 1;
}

/** Conta TODA tentativa que chega à conferência (acerto ou erro) no contador do IP (teto por IP). */
export function recordLoginAttempt(ip, now = Date.now()) {
  if (ip) bump(ips, ip, now);
}

/** Soma uma falha de login nos contadores da conta e do usuário+IP. */
export function recordLoginFailure(username, ip = '', now = Date.now()) {
  for (const [store, key] of failureCounters(username, ip)) bump(store, key, now);
}

/** Sucesso (ou troca de senha conferida): zera usuário+IP e a conta. O contador do IP não zera. */
export function clearLoginFailures(username, ip = '') {
  accounts.delete(username);
  if (ip) pairs.delete(pairKey(username, ip));
}

/** true se a conta está travada agora, em qualquer IP (painel do superuser). */
export function isLoginLocked(username, now = Date.now()) {
  const user = String(username ?? '').trim().toLowerCase();
  if (secondsLeft(accounts, user, ACCOUNT_MAX_FAILS, now) > 0) return true;
  const prefix = `${user}|`;
  return [...pairs.keys()].some((key) => key.startsWith(prefix) && secondsLeft(pairs, key, PAIR_MAX_FAILS, now) > 0);
}

/** Limpa a conta em todos os IPs (ação de desbloquear no painel). Não mexe no contador do IP. */
export function unlockLogin(username) {
  const user = String(username ?? '').trim().toLowerCase();
  accounts.delete(user);
  for (const key of [...pairs.keys()]) {
    if (key.startsWith(`${user}|`)) pairs.delete(key);
  }
}
