// Central de avisos (RF-17, RF-18): cria, lista, marca como lido, dispensa e resolve avisos.
// Outros cards criam avisos com createNotification / notifyAbsence e resolvem com resolveNotification,
// sem mexer no SQL. O aviso de falta só é criado aqui; quem chama é o card de remarcação (#34).
import { AppError, notFound } from './errors.js';
import {
  NOTIFICATION_KINDS, NOTIFICATION_STATUSES, kindAlwaysRequiresAction, targetRouteFor, absenceTexts,
} from '../../shared/domain/notifications.js';
import * as queries from './notification-queries.js';

/** Formato do contrato (schema Notification): requires_action vira booleano e target_route é calculado. */
export function toNotification(row) {
  return {
    id: row.id,
    kind: row.kind,
    ref_type: row.ref_type,
    ref_id: row.ref_id,
    title: row.title,
    body: row.body,
    error_code: row.error_code,
    requires_action: row.requires_action === 1,
    target_route: targetRouteFor(row.kind, row.ref_id),
    created_at: row.created_at,
    read_at: row.read_at,
    resolved_at: row.resolved_at,
    dismissed_at: row.dismissed_at,
  };
}

/**
 * Cria um aviso. Devolve o aviso, ou null se já existe um aberto do mesmo assunto (sem duplicar).
 * RN-08, CA-17.3, CA-17.4: backup, conflito e celular parado sempre exigem ação.
 * @param {{kind: string, refType?: string, refId?: string|number, title: string, body?: string,
 *   errorCode?: string|null, requiresAction?: boolean}} input
 */
export function createNotification(db, input) {
  if (!NOTIFICATION_KINDS.includes(input.kind)) throw new AppError(422, 'Tipo de aviso inválido.');
  if (!input.title) throw new AppError(422, 'O aviso precisa de um título.');
  const requiresAction = kindAlwaysRequiresAction(input.kind) || input.requiresAction === true;
  const id = queries.insertNotification(db, {
    kind: input.kind,
    refType: input.refType ?? '',
    refId: String(input.refId ?? ''),
    title: input.title,
    body: input.body ?? '',
    errorCode: input.errorCode ?? null,
    requiresAction: requiresAction ? 1 : 0,
  });
  return id === null ? null : toNotification(queries.findById(db, id));
}

/**
 * Resolve os avisos abertos do assunto (ex.: a remarcação existe, o conflito foi conferido).
 * É assim que o aviso "some" (CA-17.3). Devolve quantos avisos foram resolvidos.
 */
export function resolveNotification(db, kind, refType, refId) {
  return queries.resolveOpen(db, kind, refType, String(refId ?? ''));
}

/** Aviso de falta (RF-18, CA-18.1): "<Aluno> faltou, remarcar?". Só cria o aviso; não remarca. */
export function notifyAbsence(db, { appointmentId, studentName, date, startTime }) {
  const { title, body } = absenceTexts({ studentName, date, startTime });
  return createNotification(db, {
    kind: 'absence', refType: 'appointment', refId: appointmentId, title, body,
  });
}

/** Lista a central. status 'open' = só os que ainda pedem atenção; 'all' = inclui resolvidos e dispensados. */
export function listNotifications(db, status = 'open') {
  if (!NOTIFICATION_STATUSES.includes(status)) {
    throw new AppError(422, 'Filtro de avisos inválido.', { errors: { status: 'Use open ou all.' } });
  }
  return {
    items: queries.listRows(db, status === 'open').map(toNotification),
    unread_count: queries.countUnread(db),
    open_count: queries.countOpen(db),
  };
}

/** Marca como lido (CA-17.2). Não resolve o assunto. */
export function markNotificationRead(db, id) {
  const row = queries.findById(db, id);
  if (!row) throw notFound('Aviso');
  queries.markRead(db, id);
  return toNotification(queries.findById(db, id));
}

/** "Não vai remarcar" (CA-18.3). Aviso que exige ação não se dispensa (409). */
export function dismissNotification(db, id) {
  const row = queries.findById(db, id);
  if (!row) throw notFound('Aviso');
  if (row.requires_action === 1) {
    throw new AppError(409, 'Este aviso só some quando o assunto for resolvido. Não dá para dispensar.');
  }
  if (row.dismissed_at === null && row.resolved_at === null) queries.dismiss(db, id);
  return toNotification(queries.findById(db, id));
}

/**
 * Janela do "Desfazer" (fluxos.md, pacote-front.md e revisao-usabilidade.md: 5 s). O servidor aceita mais
 * UNDO_GRACE_MS de folga, porque o aviso é gravado antes de o toast aparecer na tela e a resposta leva um tempo.
 */
export const UNDO_WINDOW_MS = 5000;
export const UNDO_GRACE_MS = 3000;

/**
 * Desfaz a dispensa (ou a marca de lido) dentro da janela. Dispensa: o aviso volta a ficar aberto.
 * 404 se não existe; 409 se já foi resolvido, se a janela passou, se nada há para desfazer ou se o assunto
 * já tem outro aviso aberto (o aviso não pode voltar, para não duplicar).
 */
export function undoNotification(db, id, now = Date.now()) {
  const row = queries.findById(db, id);
  if (!row) throw notFound('Aviso');
  if (row.resolved_at !== null) throw new AppError(409, 'Este aviso já foi resolvido. Não dá para desfazer.');
  const within = (iso) => iso !== null && now - Date.parse(iso) <= UNDO_WINDOW_MS + UNDO_GRACE_MS;
  if (row.dismissed_at !== null) {
    if (!within(row.dismissed_at)) throw new AppError(409, 'O prazo para desfazer passou.');
    if (queries.findOtherOpenSameSubject(db, row)) {
      throw new AppError(409, 'Já existe um aviso aberto deste assunto. Não dá para desfazer.');
    }
    queries.reopenDismissed(db, id, row.dismissed_at);
    return toNotification(queries.findById(db, id));
  }
  if (row.read_at !== null) {
    if (!within(row.read_at)) throw new AppError(409, 'O prazo para desfazer passou.');
    queries.unmarkRead(db, id);
    return toNotification(queries.findById(db, id));
  }
  throw new AppError(409, 'Não há o que desfazer neste aviso.');
}

/** Avisos abertos que ainda não foram lidos (Dashboard.notifications_unread, CA-17.2). */
export function countUnreadNotifications(db) {
  return queries.countUnread(db);
}
