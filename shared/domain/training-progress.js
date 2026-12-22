// Andamento do treino no atendimento: quantos exercícios já foram marcados (ADR-0008, RF-19, RN-12).
// Função pura, sem banco nem tela: o servidor, as telas e (depois) o celular offline fazem a mesma conta.

/** Texto do selo: "1/2 exercícios"; no singular, "0/1 exercício" (T-08.1). */
export function progressLabel(done, total) {
  return `${done}/${total} ${total === 1 ? 'exercício' : 'exercícios'}`;
}

/**
 * Andamento do atendimento inteiro: soma os treinos do dia. Realizado só quando todos os treinos
 * do atendimento estão realizados (RN-12 aplicada a cada treino).
 * @param {Array<{done: number, total: number, complete: boolean}>} blockProgresses andamento de cada treino
 */
export function appointmentProgress(blockProgresses) {
  const done = blockProgresses.reduce((sum, p) => sum + p.done, 0);
  const total = blockProgresses.reduce((sum, p) => sum + p.total, 0);
  return {
    done,
    total,
    complete: blockProgresses.length > 0 && blockProgresses.every((p) => p.complete),
    label: progressLabel(done, total),
  };
}

/**
 * Andamento de um treino a partir de uma marcação por exercício.
 * RN-12: o treino só conta como realizado quando TODOS os exercícios estão marcados.
 * Treino sem exercício nunca é realizado (o `every` de lista vazia daria verdadeiro, então isso é tratado à parte).
 * @param {boolean[]} doneFlags um item por exercício previsto, na ordem do treino (true = marcado)
 * @returns {{ done: number, total: number, complete: boolean, label: string }}
 */
export function trainingProgress(doneFlags) {
  const total = doneFlags.length;
  const done = doneFlags.filter(Boolean).length;
  return {
    done,
    total,
    complete: total > 0 && done === total,
    label: progressLabel(done, total),
  };
}
