// Sessão de usuário vencida (AUTH-301). Quando a API recusa por sessão, o login aparece com este aviso.
// Não apaga a fila offline nem a cópia: quem decide isso é o "Sair" (local-copy.js).
export const SESSION_EXPIRED_TEXT = 'Sua sessão venceu. Entre novamente.';

/** 401 AUTH-301 de uma chamada que não é de login nem pública. O 401 de aparelho (SYNC-302) fica de fora. */
export function isSessionExpired({ status, code, url = '' }) {
  return status === 401 && code === 'AUTH-301' && !url.startsWith('/auth/') && !url.startsWith('/public/');
}
