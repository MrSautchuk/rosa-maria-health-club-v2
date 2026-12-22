// Senha provisória para conta nova ou redefinida (painel-administrativo.md, item 3). 16 caracteres em
// 4 grupos de 4 separados por hífen. Sem 0, O, 1, l e I: a pessoa copia do papel sem confundir.
// randomInt (e não resto de byte) porque o alfabeto não tem tamanho potência de 2: sem viés.
import { randomInt } from 'node:crypto';
import { findPasswordProblem } from './password-policy.js';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
const GROUPS = 4;
const GROUP_SIZE = 4;
const MAX_TRIES = 20;

function randomChars(count) {
  let text = '';
  for (let i = 0; i < count; i += 1) text += ALPHABET[randomInt(ALPHABET.length)];
  return text;
}

function buildPassword() {
  return Array.from({ length: GROUPS }, () => randomChars(GROUP_SIZE)).join('-');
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
