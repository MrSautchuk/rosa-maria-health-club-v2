import fs from 'node:fs';
import { createR2Client } from './r2-client.js';
// Ponto de entrada do backup (ADR-0014). O painel usa só getBackupStatus(db, deps, now).
export { getBackupStatus, runBackupNow, recoverInterruptedRuns, startBackupScheduler, nextRunAt, backupTime, RETENTION_DAYS } from './backup.js';
export { generateKeyPair, encryptBackup, decryptBackup } from './crypto.js';
export { BackupError } from './errors.js';

/**
 * Monta as dependências do backup a partir da configuração (server/config.js). Sem endpoint, bucket ou
 * chaves do R2, ou sem arquivo de chave pública, o cliente fica null e o backup não tenta enviar.
 * @param {{ backup: { endpoint: string, bucket: string, accessKeyId: string, secretAccessKey: string, publicKeyFile: string }, uploadsDir: string }} config
 */
export function backupDepsFromConfig({ backup: cfg, uploadsDir }) {
  const hasR2 = [cfg.endpoint, cfg.bucket, cfg.accessKeyId, cfg.secretAccessKey].every((v) => v.trim() !== '');
  const publicKeyPem = cfg.publicKeyFile && fs.existsSync(cfg.publicKeyFile) ? fs.readFileSync(cfg.publicKeyFile, 'utf8') : '';
  const client = hasR2 ? createR2Client({
    endpoint: cfg.endpoint, bucket: cfg.bucket, accessKeyId: cfg.accessKeyId, secretAccessKey: cfg.secretAccessKey,
  }) : null;
  return { client, publicKeyPem, uploadsDir };
}
