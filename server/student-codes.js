// Contador do código interno RM-XXXX dos alunos (decisão D4, 31/12/2026). O último número usado fica em settings,
// então o código de um aluno excluído nunca volta a ser dado a outro (a nutricionista pode ter o código anotado).
// Sem import de db.js: migrations.js usa este arquivo, e db.js usa migrations.js (evita ciclo).
import { formatInternalCode } from '../shared/domain/student-code.js';

const LAST_NUMBER_KEY = 'student_code_last';

/** Maior número já usado: o dos alunos atuais ou o guardado no contador (o que for maior). */
export function lastInternalCodeNumber(db) {
  const row = db.prepare('SELECT MAX(CAST(SUBSTR(internal_code, 4) AS INTEGER)) AS m FROM students WHERE internal_code IS NOT NULL').get();
  const saved = db.prepare('SELECT value FROM settings WHERE key = ?').get(LAST_NUMBER_KEY)?.value;
  return Math.max(Number(row?.m ?? 0), Number(saved ?? 0));
}

function saveLastNumber(db, number) {
  db.prepare(`INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value`).run(LAST_NUMBER_KEY, String(number));
}

/**
 * Gera o próximo código e grava o contador. Chame dentro da mesma transação que grava o aluno.
 * @returns {string} ex.: 'RM-0042'
 */
export function nextInternalCode(db) {
  const number = lastInternalCodeNumber(db) + 1;
  saveLastNumber(db, number);
  return formatInternalCode(number);
}

/** Dá código a todo aluno que ainda não tem, na ordem dos ids (migração 4). Rodar de novo não muda nada. */
export function fillMissingInternalCodes(db) {
  const missing = db.prepare('SELECT id FROM students WHERE internal_code IS NULL ORDER BY id').all();
  if (missing.length === 0) return;
  let number = lastInternalCodeNumber(db);
  const save = db.prepare('UPDATE students SET internal_code = ? WHERE id = ?');
  for (const { id } of missing) {
    number += 1;
    save.run(formatInternalCode(number), id);
  }
  saveLastNumber(db, number);
}
