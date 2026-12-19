// Primeiro acesso (decisão de 17/12/2026): enquanto a senha provisória não foi trocada, a API só aceita
// a troca de senha. Fica depois do requireAuth e antes do requireRole. Fechado por padrão: qualquer outra
// rota responde 403 com AUTH-307.
import { isFirstLoginRoute } from '../../shared/domain/permissions.js';
import { AppError } from '../services/errors.js';

/** @returns {import('express').RequestHandler} */
export function requirePasswordChange() {
  return function requirePasswordChangeCheck(req, res, next) {
    if (!req.user?.must_change_password) return next();
    if (isFirstLoginRoute(req.method, req.path)) return next();
    throw new AppError(403, 'Troque sua senha para continuar.', { code: 'AUTH-307' });
  };
}
