// Saúde do sistema para o painel (painel-administrativo.md, item 2): versão, espaço livre no disco e
// tamanho do banco. Backup e sincronização com o celular ainda não existem, então voltam nulos.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const PACKAGE_FILE = fileURLToPath(new URL('../../package.json', import.meta.url));
const APP_VERSION = JSON.parse(fs.readFileSync(PACKAGE_FILE, 'utf8')).version;

// Pasta onde o banco mora (é ali que o disco importa). Banco em memória (testes) usa a pasta atual.
function dataFolder(db) {
  const main = db.prepare('PRAGMA database_list').all().find((row) => row.name === 'main');
  return main?.file ? path.dirname(main.file) : process.cwd();
}

function databaseBytes(db) {
  const pages = db.prepare('PRAGMA page_count').get().page_count;
  const pageSize = db.prepare('PRAGMA page_size').get().page_size;
  return pages * pageSize;
}

/** Estado do servidor para a tela de saúde. */
export function health(db) {
  const disk = fs.statfsSync(dataFolder(db));
  return {
    version: APP_VERSION,
    disk_free_bytes: Number(disk.bavail) * Number(disk.bsize),
    db_size_bytes: databaseBytes(db),
    last_backup: null,
    last_sync: null,
  };
}
