import { useEffect, useRef, useState } from 'react';
import { readQueue, OUTBOX_EVENT } from '../lib/sync-outbox.js';
import { pendingCount } from '../lib/sync-queue.js';
import { badgeText, useSyncStatus, DONE_FLASH_MS } from '../lib/sync-status.js';

// Indicador de pendências do celular (ADR-0002 §3, ADR-0002 consequências: "N marcações pendentes" bem visível).
// "Enviando…" enquanto a fila sai; "Tudo enviado ✓" por alguns segundos quando esvazia (a Rosa sabe que pode
// fechar o app). Sem pendências e sem envio, não aparece.
export default function PendingSyncBadge() {
  const [count, setCount] = useState(() => pendingCount(readQueue()));
  const { sending } = useSyncStatus();
  const [justEmptied, setJustEmptied] = useState(false);
  const wasPending = useRef(count > 0);

  useEffect(() => {
    const refresh = () => setCount(pendingCount(readQueue()));
    window.addEventListener(OUTBOX_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener(OUTBOX_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  useEffect(() => {
    if (count > 0) {
      wasPending.current = true;
      setJustEmptied(false);
      return undefined;
    }
    if (!wasPending.current) return undefined;
    wasPending.current = false;
    setJustEmptied(true);
    const timer = setTimeout(() => setJustEmptied(false), DONE_FLASH_MS);
    return () => clearTimeout(timer);
  }, [count]);

  const text = badgeText({ sending, count, justEmptied });
  if (!text) return null;
  return (
    <p role="status" className="m-sync-pending">
      {text}
    </p>
  );
}
