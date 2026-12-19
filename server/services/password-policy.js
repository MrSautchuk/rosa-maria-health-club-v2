// Regras de senha da Rosa (item 2 do plano de 17/12/2026). Valem só ao CRIAR ou TROCAR senha:
// o login não passa por aqui, então quem já tem senha mais curta continua entrando.
// Lista local, sem rede e sem serviço externo. A ideia veio do dublê `local` do plataforma-treinos.
export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

// Senhas comuns em português e inglês, em minúsculas. Lista modesta de propósito.
const COMMON_PASSWORDS = new Set([
  '0123456789', '1234567890', '12345678910', '123456789', '12345678', '1234567', '123123123',
  '1q2w3e4r5t', '1q2w3e4r', 'qwertyuiop', 'abcdefghij', 'asdfghjkl', 'zxcvbnmasd', 'iloveyou',
  'password', 'password123', 'passw0rd', 'senha', 'senha1234', 'senha12345', 'senha123456',
  'mudar12345', 'rosamaria', 'rosamaria123', 'rosamaria1234', 'bemvindo', 'bemvindo123',
  'academia123', 'treino1234', 'futebol123', 'flamengo123', 'corinthians123', 'palmeiras123',
  'brasil1234', 'teamo123456', 'welcome123', 'letmein123', 'admin12345',
]);

// Palavras-base que, com números no fim (ex.: 'rosamaria2026'), também são óbvias.
const COMMON_STEMS = new Set([
  'senha', 'password', 'rosamaria', 'bemvindo', 'mudar', 'admin', 'academia', 'treino', 'welcome',
]);

// RN de senha: variações óbvias = palavra-base + só números no fim.
function isCommonPassword(password) {
  const lower = password.toLowerCase();
  if (COMMON_PASSWORDS.has(lower)) return true;
  const stem = lower.replace(/[0-9]+$/, '');
  return stem.length >= 4 && COMMON_STEMS.has(stem);
}

/**
 * Devolve a mensagem do primeiro problema da senha, ou null se a senha passa nas regras.
 * @param {string} password senha digitada
 * @param {string} username nome de usuário da conta (senha igual a ele é recusada)
 */
export function findPasswordProblem(password, username = '') {
  const pwd = String(password ?? '');
  if (pwd.length < PASSWORD_MIN_LENGTH) return `A senha deve ter pelo menos ${PASSWORD_MIN_LENGTH} caracteres.`;
  if (pwd.length > PASSWORD_MAX_LENGTH) return `A senha deve ter no máximo ${PASSWORD_MAX_LENGTH} caracteres.`;
  if (isCommonPassword(pwd)) return 'Essa senha é muito comum e fácil de descobrir. Escolha outra.';
  if (pwd.toLowerCase() === String(username).trim().toLowerCase()) {
    return 'A senha não pode ser igual ao nome de usuário.';
  }
  return null;
}
