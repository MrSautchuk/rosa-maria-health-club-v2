// Autenticação do celular nas rotas /api/sync/* (ADR-0002 §4, ADR-0011): Authorization: Bearer <device_token>.
// No banco fica só o SHA-256 do token (devices.token_hash). Revogado (revoked_at) não passa: revogar invalida o token.
import { createHash } from 'node:crypto';
import { AppError } from '../services/errors.js';

const BEARER = /^Bearer\s+(\S+)$/;

/** Confere o device token e põe o aparelho em req.device ({ id, name }). Sem sessão de usuário. */
export function requireDevice(db) {
  return function requireDeviceCheck(req, res, next) {
    const match = BEARER.exec(String(req.headers.authorization ?? ''));
    const hash = match ? createHash('sha256').update(match[1]).digest('hex') : null;
    const device = hash
      ? db.prepare('SELECT id, name, revoked_at FROM devices WHERE token_hash = ?').get(hash)
      : null;
    // Aparelho revogado em Configurações (o token continua no banco, só marcado): AUTH-305 (catálogo).
    if (device && device.revoked_at) throw new AppError(401, 'Este celular foi desconectado do sistema.', { code: 'AUTH-305' });
    if (!device) throw new AppError(401, 'Este celular não está mais conectado. Use Configurações para conectar de novo.', { code: 'SYNC-302' });
    req.device = { id: device.id, name: device.name };
    next();
  };
}
