import { detectPlatform, ensureDevice, clearRevokedMarker } from './device-token.js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler } from './api.js';
import { readQueue } from './sync-outbox.js';
import { applyWipe, logoutWarning, wipePlan } from './local-copy.js';
import { SESSION_EXPIRED_TEXT } from './session.js';
import { forgetLockCredentialAfterPasswordLogin, markUnlockedThisSession } from './app-lock.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, loading: true, notice: null });

  const refresh = useCallback(async () => {
    try {
      const data = await api.get('/auth/me');
      setState({ user: data?.authenticated ? data.user : null, loading: false, notice: null });
    } catch {
      setState({ user: null, loading: false, notice: null });
    }
  }, []);

  useEffect(() => {
    refresh();
    // Sessão vencida: volta ao login com aviso, na mesma URL (a rota volta sozinha depois do login).
    // Não apaga fila nem cópia.
    setUnauthorizedHandler(() => setState((s) => ({
      user: null,
      loading: false,
      notice: s.user ? SESSION_EXPIRED_TEXT : null,
    })));
    return () => setUnauthorizedHandler(null);
  }, [refresh]);

  const login = useCallback(async (username, password) => {
    const data = await api.post('/auth/login', { username, password });
    setState({ user: data.user, loading: false, notice: null });
    // Entrou com a senha: o celular não pede a trava de novo nesta página (ADR-0015 §5).
    markUnlockedThisSession();
    forgetLockCredentialAfterPasswordLogin(globalThis.localStorage);
    // Celular (card #77): entrou de novo, então o aparelho se registra (uma vez) e guarda o token.
    const platform = detectPlatform(globalThis.navigator?.userAgent);
    clearRevokedMarker(globalThis.localStorage);
    if (platform) ensureDevice({ storage: globalThis.localStorage, post: api.post, platform }).catch(() => {});
    return data.user;
  }, []);

  /** Sair. Com marcações não enviadas, pede confirmação (false se o usuário desistir). Apaga a cópia; a fila fica. */
  const logout = useCallback(async () => {
    const storage = globalThis.localStorage;
    const warning = logoutWarning(readQueue(storage).length);
    if (warning && !globalThis.confirm(warning)) return false;
    try {
      await api.post('/auth/logout', {});
    } catch {
      // mesmo se a rede falhar, limpa a sessão local na tela
    }
    await applyWipe(wipePlan('logout'), storage);
    setState({ user: null, loading: false, notice: null });
    return true;
  }, []);

  /** "Usar a senha" da trava: mostra o login sem chamar o servidor e sem apagar a cópia nem a fila (ADR-0015 §7). */
  const leaveToPassword = useCallback(() => {
    setState((s) => ({ user: null, loading: false, notice: s.notice }));
  }, []);

  const value = useMemo(() => ({
    user: state.user,
    loading: state.loading,
    notice: state.notice,
    login,
    logout,
    leaveToPassword,
    refresh,
  }), [state.user, state.loading, state.notice, login, logout, leaveToPassword, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
