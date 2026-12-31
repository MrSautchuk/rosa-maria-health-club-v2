// GET /system/status (contrato: docs/arquitetura/openapi.yaml, schema SystemStatus; CA-16.2).
// Versão, espaço em disco, aparelhos e alertas do computador. Usa a mesma leitura da saúde do painel.
import fs from 'node:fs';
import { isDiskLow } from './disk.js';
import { diskAlertBytes } from './admin-settings.js';
import { listDevices } from './devices.js';
import { health as adminHealth } from './admin-health.js';

/** Estado do sistema para as Configurações e a Visão geral. `statfs` é injetável nos testes. */
export function systemStatus(db, { statfs = fs.statfsSync } = {}) {
  const current = adminHealth(db, { statfs });
  return {
    version: current.version,
    schema_version: db.prepare('PRAGMA user_version').get().user_version,
    disk_free_bytes: current.disk_free_bytes,
    disk_total_bytes: current.disk_total_bytes,
    disk_free_percent: current.disk_free_percent,
    disk_low: isDiskLow(current.disk_free_bytes, diskAlertBytes(db)),
    alerts: current.alerts,
    devices: listDevices(db),
  };
}
