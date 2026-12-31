// Saúde do sistema para o painel (painel-administrativo.md, item 2): versão, espaço em disco, tamanho do
// banco, status do backup e alertas. Sincronização com o celular ainda não existe e volta nula.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkDiskAlert, dataFolder, measureDisk } from './disk.js';
import { getBackupStatus } from './backup/index.js';
import { diskAlertBytes } from './admin-settings.js';

const PACKAGE_FILE = fileURLToPath(new URL('../../package.json', import.meta.url));
const APP_VERSION = JSON.parse(fs.readFileSync(PACKAGE_FILE, 'utf8')).version;

function databaseBytes(db) {
  const pages = db.prepare('PRAGMA page_count').get().page_count;
  const pageSize = db.prepare('PRAGMA page_size').get().page_size;
  return pages * pageSize;
}

/** Uma palavra para o resumo do backup na saúde. */
function backupSummary(status) {
  if (!status.destination_configured) return 'ainda não configurado';
  if (status.last_ok === null) return 'ainda não rodou';
  return status.last_ok ? 'deu certo' : 'não deu certo';
}

/**
 * Estado do servidor para a tela de saúde. `statfs` e `backup` (client e chave do R2) são injetáveis nos testes.
 * `backup` traz a situação completa (último, tamanho, próximo, alerta); `backup_status` é o resumo em uma palavra.
 */
export function health(db, { statfs = fs.statfsSync, backup = {} } = {}) {
  const disk = measureDisk(dataFolder(db), statfs);
  const backupStatus = getBackupStatus(db, backup);
  return {
    version: APP_VERSION,
    disk_free_bytes: disk.free_bytes,
    disk_total_bytes: disk.total_bytes,
    disk_free_percent: disk.free_percent,
    db_size_bytes: databaseBytes(db),
    backup_status: backupSummary(backupStatus),
    backup: backupStatus,
    alerts: checkDiskAlert(disk, diskAlertBytes(db)),
    last_backup: backupStatus.last_ok_at,
    last_sync: null,
  };
}
