// Cabeçalhos de segurança de toda resposta (API, páginas e erros). Sem biblioteca: são poucas linhas fixas.
// A CSP só libera o próprio domínio: o front não tem script nem estilo inline (conferido no build).

const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

// Permissões mínimas: o sistema não usa câmera, microfone, localização, pagamento nem USB.
const PERMISSIONS_POLICY = 'camera=(), microphone=(), geolocation=(), payment=(), usb=()';

// Vale para qualquer conexão, HTTP ou HTTPS.
const COMMON_HEADERS = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'Permissions-Policy': PERMISSIONS_POLICY,
  'Cross-Origin-Opener-Policy': 'same-origin',
};

// HSTS só em HTTPS: em HTTP não protege nada e atrapalha o desenvolvimento local.
// Sem includeSubDomains: o domínio da VPS pode ter outros subdomínios que não controlamos.
const HSTS_HEADER = 'max-age=31536000';

// Mesma regra do cookie de sessão (require-auth.js): HTTPS direto ou via proxy que informa o protocolo.
const isHttps = (req) => Boolean(req.secure || req.socket?.encrypted || req.headers['x-forwarded-proto'] === 'https');

export function securityHeaders() {
  return (req, res, next) => {
    res.set(COMMON_HEADERS);
    if (isHttps(req)) res.set('Strict-Transport-Security', HSTS_HEADER);
    next();
  };
}
