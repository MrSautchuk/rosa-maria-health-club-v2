// Sair pela tela de erro (ErrorBoundary; decisão do Allan, 23/12/2026). Duas saídas:
// - Sair: encerra a sessão e mantém a cópia local e a fila (marcações não enviadas continuam guardadas).
// - Sair e apagar os dados deste aparelho: pede confirmação e apaga a cópia, a fila e as fotos guardadas.
// O aparelho (identidade do envio) fica, como no Sair normal. Esta parte é pura; o efeito fica no ErrorBoundary.
import { wipePlan } from './local-copy.js';

/** Cache de fotos do service worker (runtimeCaching "fotos" em vite.config.js). */
export const CACHE_FOTOS = 'fotos';

/**
 * O que apagar no "Sair e apagar". Parte do plano do revogado (cópia, fila e cache da API), que é o que o
 * computador faz quando desconecta o aparelho; soma o cache de fotos, que também é cópia local.
 */
export function planoApagarDoAparelho() {
  const base = wipePlan('revoked');
  return { storageKeys: base.storageKeys, cacheNames: [...base.cacheNames, CACHE_FOTOS] };
}

/**
 * Texto da confirmação de "Sair e apagar" (T-26, a aprovar pelo Allan). Com marcações não enviadas, diz quantas
 * vão se perder, no singular e no plural. Sem fila, só diz o que some.
 */
export function textoConfirmacaoApagar(pendentes) {
  const n = Number.isFinite(pendentes) && pendentes > 0 ? Math.floor(pendentes) : 0;
  const perda = n === 0 ? ''
    : n === 1 ? ' Há 1 marcação não enviada: ela será perdida.'
      : ` Há ${n} marcações não enviadas: elas serão perdidas.`;
  return `A cópia, as marcações guardadas e as fotos deste aparelho serão apagadas. Os dados já enviados continuam no computador.${perda}`;
}
