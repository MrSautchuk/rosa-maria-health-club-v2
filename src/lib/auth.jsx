import { detectPlatform, ensureDevice, clearRevokedMarker, loadDevice, clearDevice, markRevoked } from './device-token.js';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler } from './api.js';
import { readQueue } from './sync-outbox.js';
import { applyWipe, logoutAction, logoutWipePlan, pendingLogoutText, revokedMessage } from './local-copy.js';
import { planoApagarDoAparelho } from './saida-tela-erro.js';
import { sessionExpiredNotice } from './session.js';
import { flushOutbox } from './sync-loop.js';
import { forgetLockCredentialAfterPasswordLogin, markUnlockedThisSession } from './app-lock.js';
import { armazenamentoLocal } from './armazenamento-local.js';
import { armazenamentoDaSessao, gravarMotivoLogin, MOTIVO_OCIOSIDADE } from './motivo-do-login.js';
import { ConfirmDialog } from '../components/ui.jsx';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ user: null, loading: true, notice: null, logoutAsk: null });

  const refresh = useCallback(async () => {
    try {
      const data = await api.get('/auth/me');
      setState({ user: data?.authenticated ? data.user : null, loading: false, notice: null, logoutAsk: null });
    } catch {
      setState({ user: null, loading: false, notice: null, logoutAsk: null });
    }
  }, []);

  useEffect(() => {
    refresh();
    // Sessão vencida: volta ao login com aviso, na mesma URL (a rota volta sozinha depois do login).
    // Não apaga fila nem cópia; com marcações pendentes, o aviso diz que continuam guardadas.
    setUnauthorizedHandler(() => setState((s) => ({
      user: null,
      loading: false,
      notice: s.user ? sessionExpiredNotice(readQueue(armazenamentoLocal()).length) : null,
      logoutAsk: null,
    })));
    return () => setUnauthorizedHandler(null);
  }, [refresh]);

  const login = useCallback(async (username, password) => {
    // Celular já registrado: manda o token guardado para o servidor vincular o aparelho a quem entrou (24/12/2026).
    const aparelho = loadDevice(armazenamentoLocal());
    const data = await api.post('/auth/login', {
      username, password, ...(aparelho ? { device_token: aparelho.device_token } : {}),
    });
    setState({ user: data.user, loading: false, notice: null, logoutAsk: null });
    // Entrou com a senha: o celular não pede a trava de novo nesta página (ADR-0015 §5).
    markUnlockedThisSession();
    forgetLockCredentialAfterPasswordLogin(armazenamentoLocal());
    // Celular (card #77): entrou de novo, então o aparelho se registra (uma vez) e guarda o token.
    const platform = detectPlatform(globalThis.navigator?.userAgent);
    clearRevokedMarker(armazenamentoLocal());
    if (platform) ensureDevice({ storage: armazenamentoLocal(), post: api.post, platform }).catch(() => {});
    return data.user;
  }, []);

  /**
   * Sai: apaga só a cópia local. A fila e o aparelho (identidade) ficam guardados.
   * revoked = o servidor recusou o aparelho: esquece o token e descarta a fila, avisando no login.
   */
  /** Encerra a sessão no servidor e apaga a cópia local. Não mexe na tela (quem chama decide). */
  const limparSessao = useCallback(async ({ revoked = false } = {}) => {
    const storage = armazenamentoLocal();
    if (revoked) {
      clearDevice(storage);
      markRevoked(storage);
    }
    try {
      await api.post('/auth/logout', {});
    } catch {
      // mesmo se a rede falhar, limpa a sessão local na tela
    }
    // Sair também apaga as fotos (cache "fotos", M7). Revogação (celular perdido) apaga a cópia, a fila e as fotos.
    await applyWipe(revoked ? planoApagarDoAparelho() : logoutWipePlan(), storage);
  }, []);

  const finishLogout = useCallback(async ({ revoked = false, discarded = 0, code = null } = {}) => {
    await limparSessao({ revoked });
    setState({
      user: null,
      loading: false,
      notice: revoked ? revokedMessage({ discarded, code }) : null,
      logoutAsk: null,
    });
  }, [limparSessao]);

  /** "Usar a senha" da trava: mostra o login sem chamar o servidor e sem apagar a cópia nem a fila (ADR-0015 §7). */
  const leaveToPassword = useCallback(() => {
    setState((s) => ({ user: null, loading: false, notice: s.notice, logoutAsk: null }));
  }, []);

  /** Tenta enviar a fila antes de sair (se há internet e aparelho). Devolve o que sobrou e se foi revogado. */
  const enviarFilaAntesDeSair = useCallback(async () => {
    const storage = armazenamentoLocal();
    const device = loadDevice(storage);
    let outcome = { remaining: readQueue(storage).length, revoked: false };
    if (outcome.remaining > 0 && device && globalThis.navigator?.onLine !== false) {
      try {
        outcome = await flushOutbox({ storage, device });
      } catch {
        outcome = { remaining: readQueue(storage).length, revoked: false };
      }
    }
    return outcome;
  }, []);

  /**
   * Sair. Se há internet, envia a fila antes (tempo curto; o badge mostra "Enviando…"). Se ainda sobrar
   * marcação, abre o diálogo do app e não sai até a Rosa confirmar. Retorna true se saiu agora.
   */
  const logout = useCallback(async () => {
    const outcome = await enviarFilaAntesDeSair();
    if (logoutAction(outcome) === 'ask') {
      setState((s) => ({ ...s, logoutAsk: { remaining: outcome.remaining } }));
      return false;
    }
    await finishLogout({ revoked: outcome.revoked, discarded: outcome.remaining, code: outcome.code });
    return true;
  }, [enviarFilaAntesDeSair, finishLogout]);

  /**
   * Trava por falta de uso no computador (decisão do Allan, 23/12/2026): sai como o Sair e grava o motivo
   * para o login mostrar uma vez. Sem diálogo de confirmação: ninguém está lá para responder.
   * A tela de login aparece já, sem os dados; o envio da fila e a limpeza seguem depois, para uma rede lenta
   * não prender a tela. As marcações não enviadas continuam guardadas no aparelho.
   */
  const sairPorOciosidade = useCallback(async () => {
    gravarMotivoLogin(armazenamentoDaSessao(), MOTIVO_OCIOSIDADE);
    setState({ user: null, loading: false, notice: null, logoutAsk: null });
    const outcome = await enviarFilaAntesDeSair();
    // Se a conta foi revogada, o aviso entra só se a pessoa ainda não entrou de novo.
    if (outcome.revoked) {
      setState((s) => (s.user ? s : { ...s, notice: revokedMessage({ discarded: outcome.remaining, code: outcome.code }) }));
    }
    await limparSessao({ revoked: outcome.revoked });
  }, [enviarFilaAntesDeSair, limparSessao]);

  const confirmLogout = useCallback(() => finishLogout(), [finishLogout]);
  const cancelLogout = useCallback(() => setState((s) => ({ ...s, logoutAsk: null })), []);

  const value = useMemo(() => ({
    user: state.user,
    loading: state.loading,
    notice: state.notice,
    login,
    logout,
    sairPorOciosidade,
    leaveToPassword,
    refresh,
  }), [state.user, state.loading, state.notice, login, logout, sairPorOciosidade, leaveToPassword, refresh]);

  const asked = state.logoutAsk;
  return (
    <AuthContext.Provider value={value}>
      {children}
      <ConfirmDialog
        open={!!asked}
        title="Sair com marcações pendentes?"
        message={pendingLogoutText(asked?.remaining ?? 0)}
        confirmLabel="Sair mesmo assim"
        onConfirm={confirmLogout}
        onCancel={cancelLogout}
      />
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
