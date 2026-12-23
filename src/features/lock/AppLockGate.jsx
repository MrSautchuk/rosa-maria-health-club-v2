import { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import { useAuth } from '../../lib/auth.jsx';
import {
  isLockAvailable, isUnlockedThisSession, markUnlockedThisSession, resetUnlockedThisSession,
} from '../../lib/app-lock.js';
import {
  initialLockState, lockEnabled, measureAway, shouldLockAfterAway, shouldShowInstallHint,
} from '../../../shared/domain/app-lock.js';
import { LockScreen } from './LockScreen.jsx';
import { armazenamentoLocal } from '../../lib/armazenamento-local.js';

export const INSTALL_HINT_KEY = 'rm_install_hint_dismissed_v1';

const NO_LOCK_TEXT = 'Este celular não tem digital nem código de tela. O app abre sem trava. Ative um código de tela nas configurações do aparelho.';
const INSTALL_TEXT = 'Instale o app: toque em Compartilhar e depois em Adicionar à Tela de Início.';

function now() {
  return { wall: Date.now(), mono: globalThis.performance?.now?.() ?? 0 };
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

/**
 * Trava do PWA no celular (ADR-0015). Só no ramo de celular e fora da casca Android.
 * Tela trancada não monta as telas do sistema (nenhum dado aparece antes do desbloqueio).
 */
export function AppLockGate({ children }) {
  const { leaveToPassword } = useAuth();
  const userAgent = globalThis.navigator?.userAgent ?? '';
  // Pelo aparelho (não pela largura): girar o iPhone não tira a trava; PC estreito não trava.
  const enabled = lockEnabled({ userAgent });

  const [coldLocked] = useState(() => initialLockState({
    enabled, unlockedThisSession: isUnlockedThisSession(),
  }));
  const [locked, setLocked] = useState(coldLocked);
  const [byIdle, setByIdle] = useState(false);
  const [noLock, setNoLock] = useState(false);
  const [hint, setHint] = useState(() => shouldShowInstallHint({ userAgent, standalone: isStandalone() })
    && armazenamentoLocal()?.getItem(INSTALL_HINT_KEY) !== '1');

  // Abrir do zero: se o aparelho não tem digital nem código de tela, o app abre sem trava com aviso fixo.
  useEffect(() => {
    if (!coldLocked) return undefined;
    let active = true;
    isLockAvailable().then((ok) => {
      if (active && !ok) { setLocked(false); setNoLock(true); }
    });
    return () => { active = false; };
  }, [coldLocked]);

  // Voltar ao app: trava se ficou fora mais de 5 minutos (medido por Date.now e performance.now).
  // Trava na hora (dados somem antes de qualquer checagem); se o aparelho não tiver trava, abre de novo com aviso.
  useEffect(() => {
    if (!enabled) return undefined;
    let awayStart = null;
    function onVisibility() {
      if (document.visibilityState === 'hidden') { awayStart = now(); return; }
      if (!awayStart) return;
      const away = measureAway(awayStart, now());
      awayStart = null;
      if (!shouldLockAfterAway(away)) return;
      resetUnlockedThisSession();
      setByIdle(true);
      setLocked(true);
      isLockAvailable().then((ok) => {
        if (!ok) { setLocked(false); setNoLock(true); }
      });
    }
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [enabled]);

  const isLocked = enabled && locked;

  if (isLocked) {
    return (
      <LockScreen
        byIdle={byIdle}
        onUnlocked={() => { markUnlockedThisSession(); setLocked(false); setByIdle(false); }}
        onNoLock={() => { markUnlockedThisSession(); setLocked(false); setNoLock(true); }}
        onPassword={leaveToPassword}
      />
    );
  }

  function dismissHint() {
    armazenamentoLocal()?.setItem(INSTALL_HINT_KEY, '1');
    setHint(false);
  }

  return (
    <>
      {noLock && enabled && (
        <div className="notice notice-warning" role="status">
          <Info aria-hidden="true" />
          <span>{NO_LOCK_TEXT}</span>
        </div>
      )}
      {hint && enabled && (
        <div className="notice notice-info">
          <Info aria-hidden="true" />
          <span>
            {INSTALL_TEXT}{' '}
            <button type="button" className="btn btn-secondary btn-sm" onClick={dismissHint}>Agora não</button>
          </span>
        </div>
      )}
      {children}
    </>
  );
}
