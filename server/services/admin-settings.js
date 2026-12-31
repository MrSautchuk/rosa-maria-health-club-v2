// Configurações do painel do superuser (Administração > Configurações): horário do backup, limite do alerta
// de disco e retenção da trilha (audit_log) e dos erros (error_log). Tudo em `settings`, com padrões.
// Alterações entram na trilha só com os nomes dos campos (nunca os valores).
import { getSetting, setSetting, tx } from '../db.js';
import { AppError } from './errors.js';
import { writeAudit } from './admin-logs.js';
import { backupTime } from './backup/index.js';
import { DISK_LOW_BYTES } from './disk.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export const ADMIN_SETTING_DEFAULTS = Object.freeze({
  disk_alert_gb: 1,
  audit_retention_days: 90,
  error_retention_days: 90,
});

// Limites fechados: o mínimo de retenção (30 dias) impede apagar a trilha inteira por engano.
export const ADMIN_SETTING_LIMITS = Object.freeze({
  disk_alert_gb: [1, 100],
  audit_retention_days: [30, 3650],
  error_retention_days: [30, 3650],
});

const ADMIN_KEYS = Object.keys(ADMIN_SETTING_DEFAULTS);

function intSetting(db, key) {
  const raw = Number(getSetting(db, key));
  return Number.isInteger(raw) && raw >= ADMIN_SETTING_LIMITS[key][0] && raw <= ADMIN_SETTING_LIMITS[key][1]
    ? raw
    : ADMIN_SETTING_DEFAULTS[key];
}

/** Limite do alerta de disco em bytes (padrão 1 GB, o mesmo da spec). */
export function diskAlertBytes(db) {
  const gb = intSetting(db, 'disk_alert_gb');
  return gb === ADMIN_SETTING_DEFAULTS.disk_alert_gb ? DISK_LOW_BYTES : gb * 1024 ** 3;
}

/** Valores atuais das configurações do superuser. */
export function readAdminSettings(db) {
  return {
    backup_time: backupTime(db),
    disk_alert_gb: intSetting(db, 'disk_alert_gb'),
    audit_retention_days: intSetting(db, 'audit_retention_days'),
    error_retention_days: intSetting(db, 'error_retention_days'),
  };
}

function checkInt(value, key, errors) {
  const [min, max] = ADMIN_SETTING_LIMITS[key];
  const n = typeof value === 'number' ? value : (typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN);
  if (!Number.isInteger(n) || n < min || n > max) {
    errors[key] = `Informe um número inteiro entre ${min} e ${max}.`;
    return null;
  }
  return n;
}

/**
 * Confere o que chegou. Só aceita os campos conhecidos; campo ausente não muda.
 * @returns {{ clean: object, errors: object }}
 */
export function validateAdminSettings(body = {}) {
  const errors = {};
  const clean = {};
  for (const key of Object.keys(body ?? {})) {
    if (key !== 'backup_time' && !ADMIN_KEYS.includes(key)) errors[key] = 'Campo desconhecido.';
  }
  if (body.backup_time !== undefined) {
    if (typeof body.backup_time === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(body.backup_time)) {
      clean.backup_time = body.backup_time;
    } else {
      errors.backup_time = 'Horário no formato HH:MM (por exemplo 03:00).';
    }
  }
  for (const key of ADMIN_KEYS) {
    if (body[key] === undefined) continue;
    const n = checkInt(body[key], key, errors);
    if (n !== null) clean[key] = n;
  }
  return { clean, errors };
}

/** Grava as configurações do painel (transação) e registra na trilha só os campos que mudaram. */
export function saveAdminSettings(db, actor, body = {}) {
  const { clean, errors } = validateAdminSettings(body);
  if (Object.keys(errors).length) throw new AppError(422, 'Confira os campos destacados.', { errors });
  const before = readAdminSettings(db);
  const changed = Object.keys(clean).filter((key) => before[key] !== clean[key]);
  const saved = tx(db, () => {
    for (const key of changed) setSetting(db, key, clean[key]);
    if (changed.length) {
      writeAudit(db, { actor, action: 'configuracao_alterada', target_type: 'configuracao', detail: `campos: ${changed.join(', ')}` });
    }
    return readAdminSettings(db);
  });
  // Retenção nova vale já: o que ficou fora do prazo sai agora, não só na próxima limpeza diária.
  if (changed.some((key) => key.endsWith('_retention_days'))) purgeExpiredLogs(db);
  return saved;
}

/**
 * Apaga da trilha (audit_log) e dos erros (error_log) o que passou da retenção configurada.
 * Chamada ao salvar, na partida do servidor e uma vez por dia.
 * @returns {{ audit_removed: number, errors_removed: number }}
 */
export function purgeExpiredLogs(db, now = new Date()) {
  const { audit_retention_days: auditDays, error_retention_days: errorDays } = readAdminSettings(db);
  const limit = (days) => new Date(now.getTime() - days * DAY_MS).toISOString();
  const audit = db.prepare('DELETE FROM audit_log WHERE at < ?').run(limit(auditDays)).changes;
  const errors = db.prepare('DELETE FROM error_log WHERE at < ?').run(limit(errorDays)).changes;
  return { audit_removed: Number(audit), errors_removed: Number(errors) };
}
