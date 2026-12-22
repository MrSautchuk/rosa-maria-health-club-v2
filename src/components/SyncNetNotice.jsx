import { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { SYNC_RETRY_EVENT, useSyncStatus } from '../lib/sync-status.js';
import { net102Due, NET102_AFTER_MS } from '../lib/sync-loop.js';

// Aviso NET-102 do celular (CA-16.4, T-15.1 e W15): 2 minutos seguidos sem alcançar o sistema.
// Aparece só depois desse tempo, some sozinho quando a conexão volta. Não bloqueia a marcação.
export default function SyncNetNotice() {
  const { unreachableSince } = useSyncStatus();
  const [, tick] = useState(0);

  // Acorda no instante em que o aviso fica devido, sem depender de outra rodada do laço.
  useEffect(() => {
    if (unreachableSince === null) return undefined;
    const wait = Math.max(0, unreachableSince + NET102_AFTER_MS - Date.now());
    const timer = setTimeout(() => tick((n) => n + 1), wait);
    return () => clearTimeout(timer);
  }, [unreachableSince]);

  if (!net102Due(unreachableSince, Date.now())) return null;
  const retry = () => globalThis.window?.dispatchEvent(new Event(SYNC_RETRY_EVENT));
  return (
    <div className="notice notice-warning m-sync-net" role="status" style={{ margin: '8px 12px' }}>
      <AlertCircle aria-hidden="true" />
      <div>
        <p style={{ margin: 0 }}>Estou sem conexão no momento. Você pode continuar marcando normalmente.</p>
        <p style={{ margin: '4px 0 8px', fontSize: 13 }}>Cód. de erro NET-102</p>
        <button type="button" className="btn btn-secondary btn-sm" onClick={retry}>Tentar de novo</button>
      </div>
    </div>
  );
}
