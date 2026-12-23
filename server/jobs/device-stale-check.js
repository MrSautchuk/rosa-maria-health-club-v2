// Aviso de 3 dias sem sincronizar (ADR-0011 §3, CA-17.4). Roda ao ligar o servidor e a cada hora.
// Para cada celular ativo cuja última sincronização (ou o cadastro, se nunca sincronizou) passou de 72 h,
// cria UM aviso device_stale aberto. Quem resolve é a sincronização completa (sync-snapshot) e a revogação
// (devices.js); este job também resolve o aviso que ficou para celular revogado ou que já voltou a sincronizar.
import { tx } from '../db.js';
import { createNotification, resolveNotification } from '../services/notifications.js';
import { STALE_AFTER_HOURS, isStale, staleTitle } from '../../shared/domain/device-staleness.js';
import { formatDateTimeBR } from '../../shared/domain/time.js';

const HOUR_MS = 60 * 60 * 1000;
export const DEVICE_STALE_CHECK_MS = HOUR_MS;

const toMs = (value) => Date.parse(String(value ?? ''));

// Aviso desse celular já foi dispensado ou resolvido depois das 72 h desta mesma parada? Então não recria.
// Uma sincronização resolve o aviso no mesmo instante em que grava last_sync_at (a nova referência), e
// isso não conta: a referência só vira parada de novo 72 h depois.
function handledForStoppage(db, deviceId, reference) {
  const limitMs = toMs(reference) + STALE_AFTER_HOURS * HOUR_MS;
  const rows = db.prepare(`
    SELECT resolved_at, dismissed_at FROM notifications
    WHERE kind = 'device_stale' AND ref_type = 'device' AND ref_id = ?`).all(deviceId);
  return rows.some((row) => [row.resolved_at, row.dismissed_at]
    .some((at) => at !== null && toMs(at) >= limitMs));
}

function bodyFor(device, reference) {
  return device.last_sync_at
    ? `Última sincronização: ${formatDateTimeBR(reference)}.`
    : `Nunca sincronizou. Cadastrado em ${formatDateTimeBR(device.created_at)}.`;
}

/**
 * Confere os celulares e cria ou resolve os avisos device_stale.
 * @param {import('node:sqlite').DatabaseSync} db
 * @param {{ now?: Date|string|number }} [options] relógio injetado (testes); padrão: agora
 * @returns {{ created: number, resolved: number }}
 */
export function checkStaleDevices(db, { now = new Date() } = {}) {
  const current = new Date(now);
  return tx(db, () => {
    const active = db.prepare('SELECT id, name, created_at, last_sync_at FROM devices WHERE revoked_at IS NULL').all();
    const activeIds = new Set(active.map((device) => device.id));
    const result = { created: 0, resolved: 0 };

    for (const device of active) {
      const reference = device.last_sync_at ?? device.created_at;
      if (!isStale(reference, current)) {
        result.resolved += resolveNotification(db, 'device_stale', 'device', device.id);
        continue;
      }
      const open = db.prepare(`
        SELECT id FROM notifications
        WHERE kind = 'device_stale' AND ref_type = 'device' AND ref_id = ?
          AND resolved_at IS NULL AND dismissed_at IS NULL`).get(device.id);
      if (open || handledForStoppage(db, device.id, reference)) continue;
      const notification = createNotification(db, {
        kind: 'device_stale',
        refType: 'device',
        refId: device.id,
        title: staleTitle(device.name),
        body: bodyFor(device, reference),
      });
      if (notification) result.created += 1;
    }

    // Avisos abertos de celular que saiu da lista de ativos (revogado): resolve.
    const openIds = db.prepare(`
      SELECT DISTINCT ref_id FROM notifications
      WHERE kind = 'device_stale' AND ref_type = 'device' AND resolved_at IS NULL AND dismissed_at IS NULL`).all();
    for (const { ref_id: refId } of openIds) {
      if (!activeIds.has(refId)) result.resolved += resolveNotification(db, 'device_stale', 'device', refId);
    }
    return result;
  });
}

/**
 * Liga o job: roda agora e depois a cada hora. Erros não derrubam o servidor (a próxima rodada tenta de novo).
 * @returns {{ tick: () => void, stop: () => void }}
 */
export function startDeviceStaleJob(db, { intervalMs = DEVICE_STALE_CHECK_MS, now = () => new Date() } = {}) {
  let stopped = false;
  const tick = () => {
    if (stopped) return;
    try {
      checkStaleDevices(db, { now: now() });
    } catch (err) {
      console.error('Conferência de celulares sem sincronizar falhou:', err.message);
    }
  };
  tick();
  const timer = setInterval(tick, intervalMs);
  timer.unref?.();
  return {
    tick,
    stop() {
      stopped = true;
      clearInterval(timer);
    },
  };
}
