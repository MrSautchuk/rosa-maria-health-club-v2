// Senha provisória para conta nova ou redefinida (painel-administrativo.md, item 3). 16 caracteres em
// 4 grupos de 4 separados por hífen. Sem 0, O, 1, l e I: a pessoa copia do papel sem confundir.
// Regra de senha (ADR-0012): sempre tem uma maiúscula, e o hífen dos grupos é o caractere especial.
// randomInt (e não resto de byte) porque o alfabeto não tem tamanho potência de 2: sem viés.
import { randomInt } from 'node:crypto';
import { findPasswordProblem } from './password-policy.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
const UPPERCASE = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
// Símbolos sem aspas, barra nem espaço: a pessoa digita e copia sem erro.
const SYMBOLS = '!#%@&*+?';
const GROUPS = 4;
const GROUP_SIZE = 4;
const MAX_TRIES = 20;

function randomChars(pool, count) {
  let text = '';
  for (let i = 0; i < count; i += 1) text += pool[randomInt(pool.length)];
  return text;
}

// Embaralha com Fisher-Yates e randomInt, para a maiúscula e o símbolo não ficarem sempre no mesmo lugar.
function shuffle(chars) {
  const list = [...chars];
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list.join('');
}

/**
 * Sorteia uma senha de `length` caracteres com pelo menos uma maiúscula.
 * withSymbol: põe um símbolo (!#%@&*+?) em posição sorteada. Sem ele, o caractere especial
 * tem de vir de outro lugar (os hífens da senha provisória).
 * Usado também pela senha da conta inicial (auth.js).
 */
export function randomSecret(length, { withSymbol = false } = {}) {
  const symbols = withSymbol ? randomChars(SYMBOLS, 1) : '';
  const base = randomChars(ALPHABET, length - symbols.length - 1) + randomChars(UPPERCASE, 1) + symbols;
  return shuffle(base);
}

function buildPassword() {
  const raw = randomSecret(GROUPS * GROUP_SIZE);
  return Array.from({ length: GROUPS }, (_, i) => raw.slice(i * GROUP_SIZE, (i + 1) * GROUP_SIZE)).join('-');
}

/**
 * Gera uma senha provisória que passa na política de senha (password-policy.js).
 * @param {string} username usuário da conta (senha igual a ele é recusada pela política)
 */
export function generateTemporaryPassword(username) {
  for (let attempt = 0; attempt < MAX_TRIES; attempt += 1) {
    const password = buildPassword();
    if (!findPasswordProblem(password, username)) return password;
  }
  throw new Error('Não foi possível gerar uma senha provisória válida.');
}
