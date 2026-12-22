// Conflito de alterações (RN-01, RF-12, ADR-0002 §6). Funções puras, sem banco: decidem qual versão vale,
// se a mesma marcação mudou dos dois lados e se a Rosa pode trocar pela outra versão.
import { ATTENDANCE, canChangeAttendance } from './attendance.js';

export const CONFLICT_KINDS = Object.freeze(['both_changed', 'rejected']);
export const CONFLICT_ENTITY_TYPES = Object.freeze(['appointment', 'exercise_mark', 'assessment']);
export const CONFLICT_RULES = Object.freeze(['latest_wins', 'absence_rescheduled', 'rule_violation', 'target_missing']);
export const CONFLICT_WINNERS = Object.freeze(['server', 'device']);

const instant = (iso) => Date.parse(iso);

/**
 * O envio trouxe uma mudança que não é do próprio aparelho sobre uma versão que já mudou (ADR-0002 §6, passos 1 e 2).
 * Sem mudança de versão, ou quando a última mudança foi do mesmo aparelho, não há conflito.
 * @param {{ baseVersion: number, currentVersion: number, lastChangedBy: string, deviceLabel: string }} input
 */
export function isConcurrentChange({ baseVersion, currentVersion, lastChangedBy, deviceLabel }) {
  if (baseVersion === currentVersion) return false;
  return lastChangedBy !== deviceLabel;
}

/**
 * RN-01: decide a presença que vale quando o mesmo atendimento foi mudado no celular e no computador.
 * Exceção: falta já remarcada no computador × presença do celular vale a falta; a presença fica no conflito.
 * Regra geral: vale a alteração mais recente (relógio de quem alterou). Empate: vale o computador.
 * @param {{ serverValue: string, serverChangedAt: string, deviceValue: string, deviceChangedAt: string,
 *   hasReschedule: boolean }} input
 * @returns {{ winner: 'server' | 'device', rule: 'latest_wins' | 'absence_rescheduled' }}
 */
export function resolveAttendanceConflict({
  serverValue, serverChangedAt, deviceValue, deviceChangedAt, hasReschedule,
}) {
  if (serverValue === ATTENDANCE.FALTA && hasReschedule && deviceValue === ATTENDANCE.PRESENTE) {
    return { winner: 'server', rule: 'absence_rescheduled' };
  }
  const winner = instant(deviceChangedAt) > instant(serverChangedAt) ? 'device' : 'server';
  return { winner, rule: 'latest_wins' };
}

/**
 * Pode trocar pela outra versão? Só conflito de presença de atendimento, e só se a regra normal da presença
 * deixa ir do valor que vale agora para o outro (RN-E3: falta com remarcação não vira presença).
 * @param {{ kind: string, entityType: string, currentValue: string, targetValue: string, hasReschedule: boolean }} input
 * @returns {boolean}
 */
export function canSwapConflict({ kind, entityType, currentValue, targetValue, hasReschedule }) {
  if (kind !== 'both_changed' || entityType !== 'appointment') return false;
  return canChangeAttendance({ attendance: currentValue }, targetValue, hasReschedule).ok;
}
