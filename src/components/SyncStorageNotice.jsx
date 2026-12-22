import { AlertCircle } from 'lucide-react';
import { useSyncStatus } from '../lib/sync-status.js';
import { getErrorCode } from '../../shared/domain/error-codes.js';

// Aviso SYNC-301 do celular (modelo-de-dados §6, RNF-09): os dados guardados passaram de 40 MB.
// Texto vem do catálogo de códigos. Não apaga nada e não bloqueia a marcação.
const ENTRY = getErrorCode('SYNC-301');

export default function SyncStorageNotice() {
  const { storageOver } = useSyncStatus();
  if (!storageOver) return null;
  return (
    <div className="notice notice-warning m-sync-storage" role="status" style={{ margin: '8px 12px' }}>
      <AlertCircle aria-hidden="true" />
      <div>
        <p style={{ margin: 0 }}>{ENTRY.message}</p>
        <p style={{ margin: '4px 0 0', fontSize: 13 }}>{ENTRY.userAction}</p>
        <p style={{ margin: '4px 0 0', fontSize: 13 }}>Cód. de erro {ENTRY.code}</p>
      </div>
    </div>
  );
}
