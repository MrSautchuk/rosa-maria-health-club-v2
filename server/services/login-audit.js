// Entrada no sistema com trilha (painel-administrativo.md, item 4): grava sucesso e falha, e marca o
// último acesso. A senha digitada nunca entra no registro. Usuário inexistente não é gravado (pode ser
// a senha digitada por engano no campo de usuário): grava-se o motivo, sem nome.
import * as auth from './auth.js';
import { nowIso } from '../db.js';
import { writeAudit } from './admin-logs.js';

// Falha: com usuário existente grava o nome (normalizado); sem usuário, grava nulo e o motivo.
function writeFailure(db, username, err, ip) {
  const name = String(username ?? '').trim().toLowerCase();
  const exists = name && db.prepare('SELECT 1 FROM users WHERE username = ? COLLATE NOCASE').get(name);
  const reason = err.status === 429 ? 'bloqueio por tentativas'
    : err.status === 500 ? 'falha ao conferir o login'
      : 'usuário ou senha inválidos';
  writeAudit(db, {
    actor: { username: exists ? name : null },
    action: 'login_falha',
    detail: exists ? reason : 'usuario_inexistente',
    ip,
  });
}

/** Confere usuário e senha. Sucesso: marca o último acesso e grava na trilha. Falha: grava e relança o erro. */
export function loginAndAudit(db, { username, password, ip = '' }) {
  let result;
  try {
    result = auth.login(db, { username, password, ip });
  } catch (err) {
    writeFailure(db, username, err, ip);
    throw err;
  }
  db.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').run(nowIso(), result.user.id);
  writeAudit(db, { actor: result.user, action: 'login_ok', ip });
  return result;
}
