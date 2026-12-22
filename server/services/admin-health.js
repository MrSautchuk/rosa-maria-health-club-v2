// Saúde do sistema para o painel (painel-administrativo.md, item 2): versão, espaço em disco, tamanho do
// banco, status do backup e alertas. Sincronização com o celular ainda não existe e volta nula.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkDiskAlert, dataFolder, measureDisk } from './disk.js';
import { getBackupStatus } from './backup-status.js';

const PACKAGE_FILE = fileURLToPath(new URL('../../package.json', import.meta.url));
const APP_VERSION = JSON.parse(fs.readFileSync(PACKAGE_FILE, 'utf8')).version;

function databaseBytes(db) {
  const pages = db.prepare('PRAGMA page_count').get().page_count;
  const pageSize = db.prepare('PRAGMA page_size').get().page_size;
  return pages * pageSize;
}

/** Estado do servidor para a tela de saúde. `statfs` é injetável nos testes. */
export function health(db, { statfs = fs.statfsSync } = {}) {
  const disk = measureDisk(dataFolder(db), statfs);
  return {
    version: APP_VERSION,
    disk_free_bytes: disk.free_bytes,
    disk_total_bytes: disk.total_bytes,
    disk_free_percent: disk.free_percent,
    db_size_bytes: databaseBytes(db),
    backup_status: getBackupStatus(),
    alerts: checkDiskAlert(db, disk),
    last_backup: null,
    last_sync: null,
  };
}
