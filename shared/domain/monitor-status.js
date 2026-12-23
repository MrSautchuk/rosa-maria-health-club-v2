// Semáforo do monitoramento do painel do superuser (robô sentinela). Função pura, usada pelo servidor
// (semáforo geral) e pela tela (avisos quando um item piora). Na tela, cada estado tem texto e ícone; nunca só cor.

export const STATUS_LEVELS = Object.freeze(['verde', 'amarelo', 'vermelho']);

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
