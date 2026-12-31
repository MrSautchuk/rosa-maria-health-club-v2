// Proteção contra CSRF na API (M4, P-04): pedido que muda dados (POST, PUT, PATCH, DELETE) é recusado com 403
// (AUTH-306) em dois casos: (1) o cabeçalho Origin é de outro site; (2) o cabeçalho Sec-Fetch-Site vale
// "cross-site" (o navegador diz que o pedido veio de outro site). Sem Origin e sem Sec-Fetch-Site (app nativo,
// celular, curl, testes) passa. Sec-Fetch-Site "same-origin", "same-site" ou "none" também passa: só o
// "cross-site" é recusado, para não quebrar app nativo, WebView e testes.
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

// Origin presente e de outro host (inclui "null").
function originDeOutroSite(req, trustProxy) {
  return req.headers.origin !== undefined && hostOf(String(req.headers.origin)) !== expectedHost(req, trustProxy);
}

// Sec-Fetch-Site presente e igual a "cross-site" (o navegador marcou o pedido como vindo de outro site).
function fetchSiteCruzado(req) {
  return String(req.headers['sec-fetch-site'] ?? '').toLowerCase() === 'cross-site';
}

/** Middleware da API: recusa escrita vinda de outro site (Origin ou Sec-Fetch-Site). @param {{ trustProxy: boolean }} options */
export function sameOriginGuard({ trustProxy }) {
  return function sameOriginCheck(req, res, next) {
    if (!CHANGING_METHODS.has(req.method)) return next();
    if (originDeOutroSite(req, trustProxy) || fetchSiteCruzado(req)) {
      throw new AppError(403, 'Seu acesso não permite esta ação.', { code: 'AUTH-306' });
    }
    return next();
  };
}
