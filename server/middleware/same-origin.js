// Proteção contra CSRF na API (M4): pedido que muda dados (POST, PUT, PATCH, DELETE) com cabeçalho Origin
// de outro site é recusado com 403 (AUTH-306). Sem Origin (app nativo, celular, curl, testes) passa:
// o navegador manda Origin em pedido entre sites, então a falta dele não é um ataque de navegador.
import { AppError } from '../services/errors.js';

const CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// Host de um Origin ("https://x.y:443" vira "x.y": a porta padrão some). Origin "null" ou inválido vira null (recusado).
function hostOf(origin) {
  try {
    return new URL(origin).host.toLowerCase();
  } catch {
    return null;
  }
}

// Atrás do proxy (TRUST_PROXY), o host público vem em X-Forwarded-Host; senão, no cabeçalho Host.
function expectedHost(req, trustProxy) {
  const forwarded = trustProxy ? String(req.headers['x-forwarded-host'] ?? '').split(',')[0].trim() : '';
  return (forwarded || String(req.headers.host ?? '')).toLowerCase();
}

/** Middleware da API: recusa escrita vinda de outra origem. @param {{ trustProxy: boolean }} options */
export function sameOriginGuard({ trustProxy }) {
  return function sameOriginCheck(req, res, next) {
    if (!CHANGING_METHODS.has(req.method) || req.headers.origin === undefined) return next();
    if (hostOf(String(req.headers.origin)) !== expectedHost(req, trustProxy)) {
      throw new AppError(403, 'Seu acesso não permite esta ação.', { code: 'AUTH-306' });
    }
    return next();
  };
}
