// Liga o ponto de extensão do envio (sync-conflicts-hook) à tabela sync_conflicts e ao aviso da central
// (RN-01, RF-12, ADR-0002 §6). O envio (sync-push) entrega o conflito no formato dele; aqui vira a forma do serviço.
import { recordConflict as storeConflict } from './conflicts.js';
import { injectRecordConflict } from './sync-conflicts-hook.js';

/** Converte o conflito do envio (kind 'attendance', winner 'computer'|'device') no formato de conflicts.js. */
export function toStoredConflict(conflict) {
  const deviceWon = conflict.winner === 'device';
  return {
    opUid: conflict.op_uid,
    kind: 'both_changed',
    rule: conflict.rule,
    entityType: 'appointment',
    entityId: conflict.appointment_id,
    field: 'attendance',
    winner: deviceWon ? 'device' : 'server',
    serverValue: conflict.server.attendance ?? null,
    serverChangedAt: conflict.server.at ?? null,
    // 'computer' quando o computador mudou por último; senão o id do celular que mudou.
    serverChangedBy: conflict.server.changed_by ?? 'computer',
    deviceValue: conflict.device_value.attendance,
    deviceChangedAt: conflict.device_value.at ?? new Date().toISOString(),
    deviceId: conflict.device_id,
  };
}

/** Passa a gravar cada conflito de presença do envio em sync_conflicts (com aviso na central). */
export function wireSyncConflicts(db) {
  injectRecordConflict((conflict) => {
    const stored = storeConflict(db, toStoredConflict(conflict));
    return { result: 'conflict', conflict_id: stored.id };
  });
}
