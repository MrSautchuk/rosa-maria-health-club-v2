// Ponto de extensão do conflito de presença (RN-01, ADR-0002 §6). A gravação real (tabela sync_conflicts e
// aviso na central) é ligada no servidor por sync-conflicts-wiring.js (wireSyncConflicts).
// Por padrão só registra no log e devolve o resultado 'conflict' para a resposta do envio.

let recorder = defaultRecorder;

function defaultRecorder(conflict) {
  console.info('[sync] conflito de presença registrado (sem tabela ainda):', JSON.stringify(conflict));
  return { result: 'conflict' };
}

/**
 * Registra um conflito detectado no envio. Chamado pelo serviço de envio (sync-push.js).
 * @param {{ kind: string, rule: string, appointment_id: number, device: string, device_id: string, op_uid: string, server: object, device_value: object, winner: 'computer'|'device', reason: string }} conflict
 * @returns {{ result: 'conflict' }}
 */
export function recordConflict(conflict) {
  return recorder(conflict);
}

/** Troca o gravador (o card #82 usa isto). Passe null para voltar ao padrão. */
export function injectRecordConflict(fn) {
  recorder = typeof fn === 'function' ? fn : defaultRecorder;
}
