// Sessão de usuário vencida (AUTH-301): só o 401 de sessão de usuário vai para o login com aviso.
import { describe, it, expect } from 'vitest';
import { isSessionExpired, SESSION_EXPIRED_TEXT } from '../src/lib/session.js';

describe('isSessionExpired', () => {
  it('401 AUTH-301 numa rota de usuário é sessão vencida', () => {
    expect(isSessionExpired({ status: 401, code: 'AUTH-301', url: '/students' })).toBe(true);
    expect(isSessionExpired({ status: 401, code: 'AUTH-301', url: '/appointments/3/marks' })).toBe(true);
  });

  it('401 de aparelho (SYNC-302) não é sessão vencida', () => {
    expect(isSessionExpired({ status: 401, code: 'SYNC-302', url: '/sync/push' })).toBe(false);
  });

  it('login e rotas públicas não disparam o aviso', () => {
    expect(isSessionExpired({ status: 401, code: 'AUTH-301', url: '/auth/me' })).toBe(false);
    expect(isSessionExpired({ status: 401, code: 'AUTH-302', url: '/auth/login' })).toBe(false);
    expect(isSessionExpired({ status: 401, code: 'AUTH-301', url: '/public/anamnese' })).toBe(false);
  });

  it('outros status não disparam o aviso', () => {
    expect(isSessionExpired({ status: 403, code: 'AUTH-301', url: '/students' })).toBe(false);
    expect(isSessionExpired({ status: 500, code: undefined, url: '/students' })).toBe(false);
  });

  it('texto do aviso na tela de login', () => {
    expect(SESSION_EXPIRED_TEXT).toBe('Seu acesso venceu. Entre de novo para continuar.');
  });
});
