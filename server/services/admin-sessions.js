// Sessões ativas de todas as contas (Administração > Configurações > Celulares e sessões). Mostra o que serve
// para revogar: número, usuário, papel, datas e se é a sessão em uso. O token (e o seu hash) nunca sai daqui.
import { AppError, notFound } from './errors.js';
import { nowIso } from '../db.js';
import { writeAudit } from './admin-logs.js';

/** Sessões ativas (não revogadas e não vencidas), a mais recente primeiro. */
export function listSessions(db, currentSessionId, now = new Date()) {
  return db.prepare(`SELECT s.id, s.created_at, s.last_seen_at, s.expires_at, u.username, u.name, u.role_code
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.revoked_at IS NULL AND s.expires_at > ?
    ORDER BY s.last_seen_at DESC, s.id DESC`)
    .all(now.toISOString())
    .map((row) => ({
      id: row.id,
      created_at: row.created_at,
      last_seen_at: row.last_seen_at,
      expires_at: row.expires_at,
      user: { username: row.username, name: row.name, role_code: row.role_code },
      current: row.id === currentSessionId,
    }));
}

/**
 * Revoga uma sessão ativa, de qualquer conta. A sessão em uso não sai por aqui (é o botão Sair).
 * Sessão inexistente ou já encerrada responde 404.
 */
export function revokeSession(db, actor, currentSessionId, sessionId) {
  if (sessionId === currentSessionId) {
    throw new AppError(422, 'Esta é a sessão que você está usando. Para sair, use o botão Sair.');
  }
  const row = db.prepare(`SELECT s.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.id = ? AND s.revoked_at IS NULL`).get(sessionId);
  if (!row) throw notFound('Sessão');
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(nowIso(), sessionId);
  writeAudit(db, {
    actor,
    action: 'sessao_revogada',
    target_type: 'sessao',
    target_id: String(sessionId),
    detail: `usuário: ${row.username}`,
  });
}
