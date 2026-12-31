// Busca de aluno para a nutricionista (portal da nutricionista, F1, decisões D3 e D4 de 31/12/2026).
// Acha por nome (sem acento e sem diferença de maiúsculas), por código RM-XXXX ou por telefone.
// Devolve só a identificação do aluno, nunca dado de saúde.
import { foldName } from '../../shared/domain/confirm-name.js';
import { internalCodeNumber } from '../../shared/domain/student-code.js';
import { AppError } from './errors.js';

// Quantos alunos a tela mostra. A busca pede um a mais para saber se há mais (has_more).
const MAX_ITEMS = 30;
const MAX_QUERY = 80;
const MIN_PHONE_DIGITS = 3;

// "RM-0001", "rm1" ou "RM 12": o termo é um código quando começa com RM e só tem número depois.
const CODE_TERM = /^rm[\s-]?\d+$/i;
// Telefone: só dígitos e pontuação comum de telefone. Assim "ana" não vira busca por telefone.
const PHONE_TERM = /^[\d\s()+-]+$/;

/** Confere o termo da busca. Devolve o texto limpo ('' = sem busca). Lista ou objeto (?q=a&q=b) é 422. */
function cleanQuery(raw) {
  if (raw === undefined || raw === null) return '';
  if (typeof raw !== 'string') throw new AppError(422, 'Confira o texto da busca.', { errors: { q: 'Use um texto só na busca.' } });
  if (raw.length > MAX_QUERY) {
    throw new AppError(422, 'A busca tem no máximo 80 caracteres.', { errors: { q: 'Use no máximo 80 caracteres.' } });
  }
  return raw.trim().replace(/\s+/g, ' ');
}

// Um termo casa com o aluno se bater no nome, no código RM ou (só para número) no telefone.
function matches(row, term) {
  if (CODE_TERM.test(term)) return internalCodeNumber(row.internal_code) === Number(term.replace(/\D/g, ''));
  if (foldName(row.name).includes(foldName(term))) return true;
  const digits = term.replace(/\D/g, '');
  return PHONE_TERM.test(term) && digits.length >= MIN_PHONE_DIGITS && row.phone.replace(/\D/g, '').includes(digits);
}

const toItem = (row) => ({
  id: row.id,
  internal_code: row.internal_code,
  name: row.name,
  phone: row.phone,
  birth_date: row.birth_date ?? null,
  active: row.active === 1,
});

/**
 * Lista de busca: com termo, procura entre todos (inclusive inativos); sem termo, só os ativos.
 * Ordem por nome e no máximo 30 itens. has_more diz se a busca tem mais que 30 (sem trazer os extras).
 * @returns {{ items: object[], has_more: boolean }}
 */
export function searchStudents(db, rawQuery) {
  const term = cleanQuery(rawQuery);
  const rows = db.prepare('SELECT id, internal_code, name, phone, birth_date, active FROM students').all();
  const found = term
    ? rows.filter((row) => matches(row, term))
    : rows.filter((row) => row.active === 1);
  found.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const page = found.slice(0, MAX_ITEMS + 1);
  return {
    items: page.slice(0, MAX_ITEMS).map(toItem),
    has_more: page.length > MAX_ITEMS,
  };
}
