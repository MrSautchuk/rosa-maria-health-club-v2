// Estado de envio do celular para a tela (ADR-0002 §3): "Enviando…", "Tudo enviado ✓" e o aviso NET-102.
// O laço de sincronização e o Sair publicam o estado; o indicador e o aviso leem por useSyncStatus.
// Sem rota nova: é só um evento na janela. A parte pura (texto do indicador) fica aqui e é testada.
import { useEffect, useState } from 'react';

export const SYNC_STATUS_EVENT = 'rm:sync-status';
/** Pedido da tela para tentar de novo agora (botão "Tentar de novo" do aviso NET-102). */
export const SYNC_RETRY_EVENT = 'rm:sync-retry';
/** Por quanto tempo "Tudo enviado ✓" fica na tela depois que a fila esvazia. */
export const DONE_FLASH_MS = 4000;

let current = Object.freeze({ sending: false, unreachableSince: null, storageOver: false });

export function getSyncStatus() {
  return current;
}

/** Atualiza o estado e avisa quem estiver ouvindo. target é a janela (null nos testes). */
export function publishSyncStatus(patch, target = globalThis.window) {
  current = Object.freeze({ ...current, ...patch });
  target?.dispatchEvent?.(new Event(SYNC_STATUS_EVENT));
}

/**
 * Texto do indicador de pendências. Enviando tem prioridade; depois a contagem; por último, o aviso de
 * "Tudo enviado ✓" logo depois que a fila esvazia (justEmptied, por alguns segundos). null = nada a mostrar.
 */
export function badgeText({ sending, count, justEmptied }) {
  if (sending) return 'Enviando…';
  if (count > 0) return count === 1 ? '1 marcação pendente' : `${count} marcações pendentes`;
  if (justEmptied) return 'Tudo enviado ✓';
  return null;
}

/** Estado de envio para a tela; atualiza quando o laço ou o Sair publicam. */
export function useSyncStatus() {
  const [status, setStatus] = useState(getSyncStatus);
  useEffect(() => {
    const sync = () => setStatus(getSyncStatus());
    globalThis.window?.addEventListener(SYNC_STATUS_EVENT, sync);
    return () => globalThis.window?.removeEventListener(SYNC_STATUS_EVENT, sync);
  }, []);
  return status;
}
