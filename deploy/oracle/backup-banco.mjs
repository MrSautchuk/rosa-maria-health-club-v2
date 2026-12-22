/* global process, console */
// Copia o banco do Rosa Maria com VACUUM INTO (cópia consistente, mesmo com o app rodando)
// e confere a cópia com PRAGMA integrity_check. Usado pelo atualizar.sh no servidor.
// Uso: node ferramentas/backup-banco.mjs <origem.db> <destino.db>
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const [origem, destino] = process.argv.slice(2);
if (!origem || !destino) {
  console.error('Uso: node backup-banco.mjs <origem.db> <destino.db>');
  process.exit(2);
}
if (!fs.existsSync(origem)) {
  console.error('Banco de origem não encontrado.');
  process.exit(3);
}
if (fs.existsSync(destino)) {
  console.error('O arquivo de destino já existe. Escolha outro nome.');
  process.exit(4);
}

const db = new DatabaseSync(origem);
try {
  // O caminho vai como texto literal; aspas simples são escapadas.
  db.exec(`VACUUM INTO '${destino.replace(/'/g, "''")}'`);
} finally {
  db.close();
}

const copia = new DatabaseSync(destino);
const { integrity_check: resultado } = copia.prepare('PRAGMA integrity_check').get();
copia.close();
if (resultado !== 'ok') {
  fs.rmSync(destino, { force: true });
  console.error('A cópia não passou na conferência de integridade. Banco original intacto.');
  process.exit(5);
}
console.log(`Cópia conferida: ${destino}`);
