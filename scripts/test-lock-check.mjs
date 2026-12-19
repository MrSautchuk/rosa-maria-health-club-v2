// Trava dos testes (versão Node do test_lock.py): confere o SHA-256 de cada teste travado.
// Reprova se um teste travado sumiu, mudou, ganhou marcação de pular ou se há teste novo sem trava.
// Uso: node scripts/test-lock-check.mjs   (usado por "npm run test:lock" e pelo CI)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const manifestPath = path.join(root, '.github/test-lock.json');

// Marcações que escondem teste (mesma lista do test_lock.py). Teste travado não pode usar nenhuma.
const SKIP_PATTERN = /\.skip\(|\.only\(|\bxit\(|\bxtest\(|\bxdescribe\(|\bfit\(|\bfdescribe\(|\.fixme\(|\.todo\(/;

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

// Lista os testes do disco (só *.test.js, como o vitest.config.js).
function testFilesOnDisk(testsDir) {
  return fs.readdirSync(testsDir).filter((name) => name.endsWith('.test.js')).sort();
}

// Compara um teste travado com o disco e devolve os problemas encontrados.
function checkLockedFile(testsDir, name, expectedHash) {
  const file = path.join(testsDir, name);
  if (!fs.existsSync(file)) return [`APAGADO: ${name}`];
  const problems = [];
  if (sha256(file) !== expectedHash) problems.push(`ALTERADO: ${name}`);
  if (SKIP_PATTERN.test(fs.readFileSync(file, 'utf8'))) problems.push(`PULADO: ${name}`);
  return problems;
}

function main() {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const testsDir = path.join(root, manifest.tests_dir);
  const locked = manifest.files;

  const problems = Object.entries(locked).flatMap(([name, hash]) => checkLockedFile(testsDir, name, hash));
  const newTests = testFilesOnDisk(testsDir).filter((name) => !(name in locked));
  problems.push(...newTests.map((name) => `SEM TRAVA: ${name} (novo teste; o Allan aprova a inclusão)`));

  if (problems.length > 0) {
    console.error('Gate "Testes intocados": REPROVADO');
    for (const problem of problems) console.error(`  - ${problem}`);
    console.error('Só o Allan autoriza mudar um teste travado.');
    process.exit(1);
  }
  console.log(`Gate "Testes intocados": APROVADO (${Object.keys(locked).length} testes travados)`);
}

main();
