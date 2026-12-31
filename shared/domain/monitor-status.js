// Semáforo do monitoramento do painel do superuser (robô sentinela). Função pura, usada pelo servidor
// (semáforo geral) e pela tela (avisos quando um item piora). Na tela, cada estado tem texto e ícone; nunca só cor.

export const STATUS_LEVELS = Object.freeze(['verde', 'amarelo', 'vermelho']);

// Códigos da família de servidor que o catálogo descreve como 500 (sem o número 9xx no nome).
const SEVERE_CATALOG_CODES = Object.freeze(['SYNC-101']);

/**
 * Erro grave (nunca pode ser ignorado e fica sempre vermelho): qualquer resposta 500 registrada com o código,
 * a família 9xx do catálogo (inesperado), ERRO-5xx e os códigos de SEVERE_CATALOG_CODES. Função pura.
 * @param {string} code código do erro (ex.: AUTH-306, ERRO-500)
 * @param {number | null | undefined} maxStatus maior status HTTP já registrado com esse código
 */
export function isSevereCode(code, maxStatus) {
  if (Number(maxStatus) >= 500) return true;
  if (SEVERE_CATALOG_CODES.includes(code)) return true;
  return /^[A-Z]+-9\d{2}$/.test(code) || /^ERRO-5\d{2}$/.test(code);
}

/** Posição do estado no semáforo (0 = verde). Estado desconhecido vale -1 e não conta como pior. */
export function statusRank(status) {
  return STATUS_LEVELS.indexOf(status);
}

/** O pior estado de uma lista. Lista vazia ou só de estados desconhecidos devolve verde. */
export function worstStatus(statuses) {
  return statuses.reduce((worst, status) => (statusRank(status) > statusRank(worst) ? status : worst), 'verde');
}

/**
 * Itens que ficaram piores em relação à leitura anterior. Sem leitura anterior (primeira vez na tela) ou
 * item novo na lista, nada é avisado: só a mudança para pior conta.
 * @param {Record<string, string> | null} previous estado anterior por id do item
 * @param {{id: string, status: string}[]} current itens da leitura atual
 */
export function worsenedItems(previous, current) {
  if (!previous) return [];
  return current.filter((item) => {
    const before = previous[item.id];
    return before !== undefined && statusRank(item.status) > statusRank(before);
  });
}
