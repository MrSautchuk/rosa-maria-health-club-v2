// Conflitos de alterações (RF-12, RN-01, CA-12.1..12.3, ADR-0002 §6). Grava o conflito com as duas versões e
// o aviso na central; lista para conferir; resolve (manter a que valeu ou trocar pela outra).
// O envio do celular (card #77) chama recordConflict dentro da própria transação.
import { tx } from '../db.js';
import { AppError, assertValid } from './errors.js';
import { createNotification, resolveNotification } from './notifications.js';
import { setAttendance } from './appointments.js';
import {
  CONFLICT_KINDS, CONFLICT_ENTITY_TYPES, CONFLICT_RULES, CONFLICT_WINNERS, canSwapConflict,
} from '../../shared/domain/conflict-rule.js';
import { CONFLICT_TEXT, shortDate } from '../../shared/domain/conflict-texts.js';
import { ERROR_CODE_FORMAT } from '../../shared/domain/error-codes.js';
import * as queries from './conflict-queries.js';

const CHOICES = ['keep', 'swap'];
const STATUSES = ['open', 'resolved', 'all'];

// Quem fez a versão do computador: 'computer' ou o nome do aparelho (ver devices.js).
const whereOf = (changedBy) => (changedBy === 'computer' ? 'Computador' : 'Celular');

// O que a outra versão diz (é ela que a troca aplicaria).
const otherValueOf = (row) => (row.winner === 'server' ? row.device_value : row.server_value);

// Mensagem da troca recusada (T-10.6 para falta já remarcada; genérica nos demais casos).
function swapBlockedReason(row, hasReschedule) {
  if (hasReschedule) {
    return CONFLICT_TEXT.swapBlocked(shortDate(row.rescheduled_date), row.rescheduled_time);
  }
  return CONFLICT_TEXT.notSwappable;
}

/** Forma do contrato Conflict (openapi), mais rescheduled_to e swap_blocked_reason para a tela. */
export function toConflict(row) {
  const hasReschedule = row.rescheduled_date != null;
  const canSwap = canSwapConflict({
    kind: row.kind,
    entityType: row.entity_type,
    currentValue: row.live_attendance,
    targetValue: otherValueOf(row),
    hasReschedule,
  });
  return {
    id: row.id,
    kind: row.kind,
    rule: row.rule,
    entity_type: row.entity_type,
    entity_id: row.entity_id,
    field: row.field,
    student_name: row.student_name ?? null,
    appointment_date: row.appointment_date ?? null,
    appointment_time: row.appointment_time ?? null,
    winner: row.winner ?? null,
    server: {
      value: row.server_value ?? null,
      changed_at: row.server_changed_at ?? null,
      changed_by: row.server_changed_by ?? null,
      where: whereOf(row.server_changed_by),
    },
    device: {
      value: row.device_value ?? null,
      changed_at: row.device_changed_at,
      device_id: row.device_id,
      device_name: row.device_name ?? null,
      received_at: row.received_at,
      where: 'Celular',
    },
    error_code: row.error_code ?? null,
    can_swap: canSwap,
    swap_blocked_reason: canSwap || row.kind === 'rejected' ? null : swapBlockedReason(row, hasReschedule),
    rescheduled_to: hasReschedule ? `${row.rescheduled_date}T${row.rescheduled_time}` : null,
    status: row.status,
    resolution: row.resolution ?? null,
    resolved_at: row.resolved_at ?? null,
  };
}

function validateInput(input) {
  const errors = {};
  if (!CONFLICT_KINDS.includes(input.kind)) errors.kind = 'Tipo de conflito inválido.';
  if (!CONFLICT_RULES.includes(input.rule)) errors.rule = 'Regra de conflito inválida.';
  if (!CONFLICT_ENTITY_TYPES.includes(input.entityType)) errors.entityType = 'Tipo de registro inválido.';
  if (!input.opUid) errors.opUid = 'Operação sem identificação.';
  if (!input.field) errors.field = 'Campo não informado.';
  if (!input.deviceId) errors.deviceId = 'Celular não informado.';
  if (!input.deviceChangedAt) errors.deviceChangedAt = 'Hora do celular não informada.';
  if (input.kind === 'both_changed' && !CONFLICT_WINNERS.includes(input.winner)) errors.winner = 'Diga qual versão valeu.';
  if (input.kind === 'rejected' && input.winner != null) errors.winner = 'Marcação recusada não tem versão vencedora.';
  if (input.kind === 'rejected' && !ERROR_CODE_FORMAT.test(input.errorCode ?? '')) errors.errorCode = 'Código de erro obrigatório.';
  assertValid(errors);
}

/**
 * Grava um conflito e o aviso "para conferir" na central (RF-17, CA-17.3). Chamado pelo envio do celular.
 * @param {object} db banco
 * @param {{ opUid: string, kind: 'both_changed'|'rejected', rule: string, entityType: string, entityId: string|number,
 *   field: string, winner?: 'server'|'device'|null, serverValue?: string|null, serverChangedAt?: string|null,
 *   serverChangedBy?: string|null, deviceValue?: string|object|null, deviceChangedAt: string, deviceId: string,
 *   receivedAt?: string, errorCode?: string|null }} input
 *   Conflito recusado (kind 'rejected') exige errorCode SYNC-xxx e winner nulo.
 * @returns {object} o conflito no formato da API
 */
export function recordConflict(db, input = {}) {
  validateInput(input);
  const deviceValue = typeof input.deviceValue === 'string' || input.deviceValue == null
    ? input.deviceValue ?? null
    : JSON.stringify(input.deviceValue);
  const rejected = input.kind === 'rejected';
  return tx(db, () => {
    const id = queries.insertConflict(db, {
      opUid: input.opUid,
      entityType: input.entityType,
      entityId: String(input.entityId),
      field: input.field,
      kind: input.kind,
      rule: input.rule,
      winner: input.winner ?? null,
      serverValue: input.serverValue ?? null,
      serverChangedAt: input.serverChangedAt ?? null,
      serverChangedBy: input.serverChangedBy ?? null,
      deviceValue,
      deviceChangedAt: input.deviceChangedAt,
      deviceId: input.deviceId,
      receivedAt: input.receivedAt,
      errorCode: input.errorCode ?? null,
    });
    createNotification(db, {
      kind: 'conflict',
      refType: 'conflict',
      refId: id,
      title: rejected ? CONFLICT_TEXT.noticeRejected : CONFLICT_TEXT.noticeTitle,
      body: rejected ? CONFLICT_TEXT.noticeRejectedBody : CONFLICT_TEXT.noticeBody,
      errorCode: input.errorCode ?? null,
    });
    return toConflict(queries.findConflict(db, id));
  });
}

/** Lista os conflitos (padrão: os que ainda pedem conferência) e o contador da Visão geral (CA-12.3). */
export function listConflicts(db, status = 'open') {
  if (!STATUSES.includes(status)) {
    throw new AppError(422, 'Filtro de marcações inválido.', { errors: { status: 'Use open, resolved ou all.' } });
  }
  return {
    items: queries.listConflicts(db, status).map(toConflict),
    open_count: queries.countOpen(db),
  };
}

/** Conflitos abertos (Dashboard.conflicts_open, CA-12.3). */
export function countOpenConflicts(db) {
  return queries.countOpen(db);
}

/**
 * Rosa confere. "keep" mantém a versão que valeu; "swap" aplica a outra pela regra normal da presença
 * (RN-E3: falta com remarcação responde 409 e o conflito continua aberto). Resolver fecha o aviso (CA-17.3).
 */
export function resolveConflict(db, id, choice) {
  if (!CHOICES.includes(choice)) {
    throw new AppError(422, CONFLICT_TEXT.invalidChoice, { errors: { choice: CONFLICT_TEXT.invalidChoice } });
  }
  return tx(db, () => {
    const row = queries.findConflict(db, id);
    if (!row) throw new AppError(404, 'Esta marcação não foi encontrada.');
    if (row.status === 'resolved') throw new AppError(409, CONFLICT_TEXT.alreadyDone);
    if (choice === 'swap') {
      const view = toConflict(row);
      if (!view.can_swap) throw new AppError(409, view.swap_blocked_reason ?? CONFLICT_TEXT.notSwappable);
      setAttendance(db, Number(row.entity_id), otherValueOf(row));
    }
    queries.markResolved(db, id, choice === 'keep' ? 'kept' : 'swapped');
    resolveNotification(db, 'conflict', 'conflict', id);
    return toConflict(queries.findConflict(db, id));
  });
}

