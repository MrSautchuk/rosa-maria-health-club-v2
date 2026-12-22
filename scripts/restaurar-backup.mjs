// Abre e restaura um arquivo do backup (ADR-0014). Usado pelo Allan no computador dele, com a chave PRIVADA.
// A chave privada nunca fica no servidor nem no repositório.
//
// Gerar o par de chaves (uma vez). A pública vai para o arquivo indicado (o servidor usa só ela);
// a privada é impressa no terminal para você guardar fora do servidor (gerenciador de senhas e cópia impressa):
//   node scripts/restaurar-backup.mjs --gerar-par-de-chaves <arquivo-da-chave-publica.pem>
//
// Restaurar um backup do banco (ou abrir uma foto de aluno):
//   node scripts/restaurar-backup.mjs <arquivo.enc> <chave-privada.pem> <saida>
// A saída não pode existir. Para o banco, a saída é um arquivo .db que pode ser conferido e copiado de volta.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { generateKeyPair, decryptBackup } from '../server/services/backup/crypto.js';
import { BackupError } from '../server/services/backup/errors.js';
// node:sqlite pelo createRequire, como em server/db.js (o vitest não resolve o import direto).
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');

const MENSAGEM_BKP_201 = 'Não deu para abrir este backup. Nada foi alterado.';

function gerarParDeChaves(arquivoPublico) {
  if (!arquivoPublico) throw new Error('Informe o arquivo onde salvar a chave pública.');
  if (fs.existsSync(arquivoPublico)) throw new Error('O arquivo da chave pública já existe. Escolha outro nome.');
  const { publicKeyPem, privateKeyPem } = generateKeyPair();
  fs.writeFileSync(arquivoPublico, publicKeyPem, { flag: 'wx' });
  console.log(`Chave pública gravada em: ${arquivoPublico}`);
  console.log('Coloque esse arquivo no servidor e aponte BACKUP_CHAVE_PUBLICA_ARQUIVO para ele.');
  console.log('\nCHAVE PRIVADA (copie agora; ela não é gravada em lugar nenhum e não será mostrada de novo):\n');
  console.log(privateKeyPem);
}

function restaurar(arquivoEnc, arquivoChavePrivada, saida) {
  if (!fs.existsSync(arquivoEnc)) throw new Error('Arquivo de backup não encontrado.');
  if (!fs.existsSync(arquivoChavePrivada)) throw new Error('Arquivo da chave privada não encontrado.');
  if (fs.existsSync(saida)) throw new Error('O arquivo de saída já existe. Escolha outro nome.');
  let plain;
  try {
    plain = decryptBackup(fs.readFileSync(arquivoEnc), fs.readFileSync(arquivoChavePrivada, 'utf8'));
  } catch (err) {
    if (err instanceof BackupError) {
      console.error(`${err.code}: ${MENSAGEM_BKP_201}`);
      process.exit(1);
    }
    throw err;
  }
  fs.mkdirSync(path.dirname(path.resolve(saida)), { recursive: true });
  fs.writeFileSync(saida, plain, { flag: 'wx' });
  if (saida.endsWith('.db')) {
    const copia = new DatabaseSync(saida);
    try {
      const { integrity_check: resultado } = copia.prepare('PRAGMA integrity_check').get();
      if (resultado !== 'ok') {
        copia.close();
        fs.rmSync(saida, { force: true });
        console.error('BKP-201: a cópia aberta não passou na conferência de integridade. Nada foi alterado no servidor.');
        process.exit(1);
      }
    } finally {
      try { copia.close(); } catch { /* já fechada */ }
    }
    console.log(`Banco restaurado e conferido: ${saida}`);
  } else {
    console.log(`Arquivo aberto: ${saida}`);
  }
}

function main(args) {
  if (args[0] === '--gerar-par-de-chaves') return gerarParDeChaves(args[1]);
  if (args.length !== 3) {
    console.error('Uso:\n  node scripts/restaurar-backup.mjs --gerar-par-de-chaves <chave-publica.pem>\n  node scripts/restaurar-backup.mjs <arquivo.enc> <chave-privada.pem> <saida>');
    process.exit(2);
  }
  return restaurar(args[0], args[1], args[2]);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  try {
    main(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

export { main };
