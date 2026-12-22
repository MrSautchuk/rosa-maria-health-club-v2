// Central de avisos (RF-17, RF-18). Regras puras, sem banco: tipos de aviso, quais exigem ação,
// para onde cada aviso leva e o texto do aviso de falta (T-11.1). Servidor e telas usam esta lista.
import { WEEKDAYS_SHORT, weekdayOf } from './time.js';

export const NOTIFICATION_KINDS = Object.freeze([
  'backup_failed', 'conflict', 'disk_low', 'update', 'absence', 'device_stale',
]);
export const NOTIFICATION_STATUSES = Object.freeze(['open', 'all']);

// RN-08, CA-17.3, CA-17.4: aviso que só some quando o assunto é resolvido (nunca dispensado).
const ACTION_KINDS = Object.freeze(['backup_failed', 'conflict', 'device_stale']);

/** Este tipo de aviso sempre exige ação (não pode ser dispensado). */
export function kindAlwaysRequiresAction(kind) {
  return ACTION_KINDS.includes(kind);
}

// Telas que resolvem o assunto (o contrato usa estes caminhos em target_route).
const TARGET_ROUTES = {
  backup_failed: () => '/configuracoes/backup',
  conflict: (refId) => `/conflitos/${encodeURIComponent(refId)}`,
  absence: (refId) => `/remarcar/${encodeURIComponent(refId)}`,
  device_stale: (refId) => `/configuracoes/celular?celular=${encodeURIComponent(refId)}`,
  disk_low: () => '/configuracoes/sistema',
  update: () => '/configuracoes/sistema',
};

/** Tela que resolve o assunto do aviso. */
export function targetRouteFor(kind, refId = '') {
  return TARGET_ROUTES[kind](refId);
}

/**
 * Título e corpo do aviso de falta (T-11.1). A data vem como 'AAAA-MM-DD' e a hora como 'HH:MM'.
 * @returns {{ title: string, body: string }}
 */
export function absenceTexts({ studentName, date, startTime }) {
  const [, month, day] = date.split('-');
  return {
    title: `${studentName} faltou, remarcar?`,
    body: `Falta de ${WEEKDAYS_SHORT[weekdayOf(date)]} ${day}/${month} às ${startTime}`,
  };
}
