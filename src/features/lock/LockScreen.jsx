import { useState } from 'react';
import { Lock } from 'lucide-react';
import { EmptyState } from '../../components/ui.jsx';
import { authenticateDevice } from '../../lib/app-lock.js';
import { armazenamentoLocal } from '../../lib/armazenamento-local.js';

// Textos: docs/design/textos-da-interface.md, T-05 (trava do celular, ADR-0015).
export const LOCK_TEXT = {
  title: 'Sistema travado',
  hintFirst: 'Para abrir, use a digital ou o código do celular.',
  hintIdle: 'Travou sozinho por segurança depois de 5 minutos sem uso.',
  unlock: 'Desbloquear',
  unlocking: 'Conferindo…',
  usePassword: 'Usar a senha',
  cancelled: 'Não foi reconhecido. Tente de novo ou use a senha.',
  failed: 'Não deu para desbloquear agora. Tente de novo ou use a senha.',
};

/** Tela trancada: não mostra nenhum dado do sistema. Só a trava e a saída para a senha. */
export function LockScreen({ byIdle = false, onUnlocked, onNoLock, onPassword }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function unlock() {
    setBusy(true);
    setError('');
    const result = await authenticateDevice(armazenamentoLocal());
    setBusy(false);
    if (result.status === 'ok') return onUnlocked();
    if (result.status === 'no-lock') return onNoLock();
    setError(result.status === 'cancel' ? LOCK_TEXT.cancelled : LOCK_TEXT.failed);
    return undefined;
  }

  return (
    <div className="m-app">
      <main className="m-body">
        <EmptyState
          icon={Lock}
          title={LOCK_TEXT.title}
          action={(
            <>
              {error && <p role="alert" className="muted">{error}</p>}
              <button type="button" className="btn btn-primary btn-lg" onClick={unlock} disabled={busy} autoFocus>
                {busy ? LOCK_TEXT.unlocking : LOCK_TEXT.unlock}
              </button>
              <button type="button" className="btn btn-secondary" onClick={onPassword} disabled={busy}>
                {LOCK_TEXT.usePassword}
              </button>
            </>
          )}
        >
          {byIdle ? LOCK_TEXT.hintIdle : LOCK_TEXT.hintFirst}
        </EmptyState>
      </main>
    </div>
  );
}
