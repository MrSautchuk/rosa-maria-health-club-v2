import { useEffect, useState } from 'react';
import { readQueue, OUTBOX_EVENT } from '../lib/sync-outbox.js';
import { pendingCount } from '../lib/sync-queue.js';

// Indicador de pendências do celular (ADR-0002 §3, ADR-0002 consequências: "N marcações pendentes" bem visível).
// Some quando a fila está vazia.
export default function PendingSyncBadge() {
  const [count, setCount] = useState(() => pendingCount(readQueue()));
  useEffect(() => {
    const refresh = () => setCount(pendingCount(readQueue()));
    window.addEventListener(OUTBOX_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(OUTBOX_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  if (count === 0) return null;
  return (
    <p role="status" className="m-sync-pending">
      {count === 1 ? '1 marcação pendente' : `${count} marcações pendentes`}
    </p>
  );
}
