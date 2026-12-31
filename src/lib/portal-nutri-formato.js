// Funções puras do portal da nutricionista (F1, decisão D3, 31/12/2026): idade, datas, busca, respostas da anamnese
// e frase de resultado para o leitor de tela. Sem React: testadas em tests/portal-nutri-formato.test.js.
import { formatDateBR, toISODate } from '../../shared/domain/time.js';

/** Mesmo limite que o servidor aceita no termo de busca (acima disso responde 422). */
export const LIMITE_BUSCA = 80;

/** Quantos alunos a API devolve no máximo (contrato de GET /api/nutritionist/students). */
export const LIMITE_RESULTADOS = 30;

const DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Idade em anos completos na data de referência. A comparação é feita sobre as partes da string,
 * sem new Date(), para não trocar o dia por causa do fuso (a idade muda no dia do aniversário).
 * @returns {number|null} null se a data estiver vazia, mal formada ou no futuro
 */
export function calcularIdade(dataISO, hoje = toISODate()) {
  const nascimento = DATA_ISO.exec(String(dataISO ?? ''));
  const referencia = DATA_ISO.exec(String(hoje ?? ''));
  if (!nascimento || !referencia) return null;
  const nascData = nascimento[0];
  const refData = referencia[0];
  if (nascData > refData) return null;
  let idade = Number(referencia[1]) - Number(nascimento[1]);
  const aniversarioAindaNaoChegou = `${referencia[2]}-${referencia[3]}` < `${nascimento[2]}-${nascimento[3]}`;
  if (aniversarioAindaNaoChegou) idade -= 1;
  return idade;
}

/** "1990-03-15" -> "15/03/1990"; sem data, o texto fixo da tela (T-36.14). */
export function formatarData(dataISO) {
  if (!DATA_ISO.test(String(dataISO ?? ''))) return 'não informada';
  return formatDateBR(dataISO);
}

/** Texto da busca: tira espaços sobrando e corta no limite. Não tira acento nem "RM-": o servidor decide. */
export function normalizarBusca(texto) {
  return String(texto ?? '').replace(/\s+/g, ' ').slice(0, LIMITE_BUSCA).trim();
}

/**
 * Resposta de uma pergunta da anamnese. Booleano vira Sim/Não; texto vazio vira "Não respondido".
 * @param {boolean|string|undefined} valor
 */
export function rotuloResposta(valor) {
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
  const texto = String(valor ?? '').trim();
  return texto ? texto : 'Não respondido';
}

/**
 * Frase anunciada (aria-live) depois de cada busca. Com 30 resultados, o texto avisa que a lista pode estar cortada.
 * @param {number} total quantidade de alunos devolvida
 */
export function resumoDaBusca(total) {
  if (total === 0) return 'Nenhum aluno encontrado.';
  if (total === 1) return '1 aluno encontrado.';
  if (total >= LIMITE_RESULTADOS) return `Mostrando até ${LIMITE_RESULTADOS} alunos. Se não achou quem procura, refine a busca.`;
  return `${total} alunos encontrados.`;
}

/** Nome de uma pergunta da anamnese a partir do modelo atual; chave que saiu do modelo ganha um rótulo genérico. */
export function rotuloDaPergunta(campos, chave) {
  const campo = (campos ?? []).find((f) => f.key === chave);
  return campo?.label || 'Pergunta fora do modelo atual';
}
