// Autenticação do celular nas rotas /api/sync/* (ADR-0002 §4, ADR-0011): Authorization: Bearer <device_token>.
// No banco fica só o SHA-256 do token (devices.token_hash). Revogado (revoked_at) não passa: revogar invalida o token.
import { createHash } from 'node:crypto';
import { AppError } from '../services/errors.js';

const BEARER = /^Bearer\s+(\S+)$/;

// Aparelho desconectado (revogado, ou do profissional que foi desativado/excluído): mesmo código AUTH-305.
const disconnected = () => new AppError(401, 'Este celular foi desconectado do sistema.', { code: 'AUTH-305' });

/**
 * Confere o device token e põe o aparelho em req.device ({ id, name }). Sem sessão de usuário.
 * M1: se o aparelho tem dono (user_id), o dono precisa existir e estar ativo. Sem dono (anterior ao v3), vale como antes.
 */
export function requireDevice(db) {
  return function requireDeviceCheck(req, res, next) {
    const match = BEARER.exec(String(req.headers.authorization ?? ''));
    const hash = match ? createHash('sha256').update(match[1]).digest('hex') : null;
    const device = hash
      ? db.prepare(`SELECT d.id, d.name, d.revoked_at, d.user_id, u.active AS owner_active
          FROM devices d LEFT JOIN users u ON u.id = d.user_id WHERE d.token_hash = ?`).get(hash)
      : null;
    if (!device) throw new AppError(401, 'Este celular não está mais conectado. Use Configurações para conectar de novo.', { code: 'SYNC-302' });
    // Aparelho revogado em Configurações (o token continua no banco, só marcado): AUTH-305 (catálogo).
    if (device.revoked_at) throw disconnected();
    if (device.user_id != null && device.owner_active !== 1) throw disconnected();
    req.device = { id: device.id, name: device.name };
    next();
  };
}
