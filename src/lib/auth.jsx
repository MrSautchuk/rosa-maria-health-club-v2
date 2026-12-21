import { detectPlatform, ensureDevice, clearRevokedMarker } from './device-token.js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, loading: true });

  const refresh = useCallback(async () => {
    try {
      const data = await api.get('/auth/me');
      setState({ user: data?.authenticated ? data.user : null, loading: false });
    } catch {
      setState({ user: null, loading: false });
    }
  }, []);

  useEffect(() => {
    refresh();
    setUnauthorizedHandler(() => setState({ user: null, loading: false }));
    return () => setUnauthorizedHandler(null);
  }, [refresh]);

  const login = useCallback(async (username, password) => {
    const data = await api.post('/auth/login', { username, password });
    setState({ user: data.user, loading: false });
    // Celular (card #77): entrou de novo, então o aparelho se registra (uma vez) e guarda o token.
    const platform = detectPlatform(globalThis.navigator?.userAgent);
    clearRevokedMarker(globalThis.localStorage);
    if (platform) ensureDevice({ storage: globalThis.localStorage, post: api.post, platform }).catch(() => {});
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout', {});
    } catch {
      // mesmo se a rede falhar, limpa a sessão local na tela
    } finally {
      setState({ user: null, loading: false });
    }
  }, []);

  const value = useMemo(() => ({
    user: state.user,
    loading: state.loading,
    login,
    logout,
    refresh,
  }), [state.user, state.loading, login, logout, refresh]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
