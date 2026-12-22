// Resumo do erro que derrubou uma tela, para o fallback mostrar.
// Só nome e mensagem curta: nunca a stack completa, nunca dados de aluno (a mensagem é cortada).
const LIMITE_MENSAGEM = 200;
const LIMITE_NOME = 80;

export function resumoDoErro(erro) {
  const nomeBruto = typeof erro?.name === 'string' ? erro.name.trim() : '';
  const textoBruto = typeof erro === 'string'
    ? erro
    : typeof erro?.message === 'string' ? erro.message : '';
  const nome = (nomeBruto || 'Error').slice(0, LIMITE_NOME);
  const mensagem = textoBruto.replace(/\s+/g, ' ').trim().slice(0, LIMITE_MENSAGEM) || 'Sem mensagem';
  return { nome, mensagem };
}
