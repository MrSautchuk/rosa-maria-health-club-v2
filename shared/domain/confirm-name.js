// Confirmação por digitação (exclusão de aluno e de usuário). Função pura: usada pela tela.
// O texto digitado vale se for igual ao nome esperado, sem diferença de maiúsculas, acentos
// nem espaços nas pontas. Espaço no meio conta (não é corrigido sozinho).

/** Forma de comparação: sem acento, sem espaço nas pontas, minúsculas (pt-BR). */
export function foldName(raw) {
  return String(raw ?? '')
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .trim()
    .toLocaleLowerCase('pt-BR');
}

/**
 * @param {unknown} typed o que a pessoa digitou
 * @param {unknown} expected o nome exato (aluno) ou o nome de usuário (usuário)
 * @returns {boolean} true só se bater e o nome esperado não estiver vazio
 */
export function namesMatch(typed, expected) {
  const target = foldName(expected);
  if (!target) return false;
  return foldName(typed) === target;
}
