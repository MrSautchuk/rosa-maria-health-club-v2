// Confere o papel de quem entrou antes de cada rota da API (RN-S4). Os papéis vêm da tabela única
// de shared/domain/permissions.js, e não de cada rota: nenhuma rota esquece a conferência.
// Fica uma vez só, logo depois do requireAuth. Fechado por padrão: rota fora da tabela, ou papel
// que não está na lista da rota, recebe 403 (AUTH-306), e o 403 vem antes do 404.
import { rolesForRoute } from '../../shared/domain/permissions.js';
import { AppError } from '../services/errors.js';

// Recusa com 403 (AUTH-306) quem não tem um dos papéis devolvidos por getRoles(req).
function checkRoles(getRoles) {
  // Nome fixo: os testes acham esta camada pela pilha do roteador da API.
  return function requireRoleCheck(req, res, next) {
    const roles = getRoles(req);
    if (!roles?.includes(req.user?.role_code)) {
      throw new AppError(403, 'Seu acesso não permite esta ação.', { code: 'AUTH-306' });
    }
    next();
  };
}

/** Papel por rota da API (tabela em shared/domain/permissions.js). @returns {import('express').RequestHandler} */
export function requireRole() {
  return checkRoles((req) => {
    // O Express responde HEAD com a rota GET: as duas pedem o mesmo papel.
    const method = req.method === 'HEAD' ? 'GET' : req.method;
    return rolesForRoute(method, req.path);
  });
}

/**
 * Papel fixo para um recurso fora da API (ex.: /uploads). Vale para qualquer caminho do mount,
 * então variações de maiúsculas ou codificação não escapam da conferência.
 * @param {readonly string[]} roles papéis que podem usar
 */
export function requireAnyRole(roles) {
  return checkRoles(() => roles);
}
