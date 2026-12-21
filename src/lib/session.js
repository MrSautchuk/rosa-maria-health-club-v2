// Sessão de usuário vencida (AUTH-301). Quando a API recusa por sessão, o login aparece com este aviso.
// Não apaga a fila offline nem a cópia: quem decide isso é o "Sair" (local-copy.js).
export const SESSION_EXPIRED_TEXT = 'Seu acesso venceu. Entre de novo para continuar.';
/** Acrescentado ao aviso quando há marcações não enviadas (decisão do Allan, 21/12/2026). */
export const SESSION_PENDING_TEXT = 'Suas marcações não enviadas continuam guardadas.';

/** Texto do aviso na tela de login: com pendências, diz que elas seguem guardadas. */
export function sessionExpiredNotice(pendingCount = 0) {
  return pendingCount > 0 ? `${SESSION_EXPIRED_TEXT} ${SESSION_PENDING_TEXT}` : SESSION_EXPIRED_TEXT;
}

/** 401 AUTH-301 de uma chamada que não é de login nem pública. O 401 de aparelho (SYNC-302) fica de fora. */
export function isSessionExpired({ status, code, url = '' }) {
  return status === 401 && code === 'AUTH-301' && !url.startsWith('/auth/') && !url.startsWith('/public/');
}
