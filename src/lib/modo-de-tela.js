// Celular ou computador (card #129). Girar o celular deitado não pode trocar de tela e apagar o que foi digitado:
// no celular deitado a largura passa de 760 px, então a regra usa também a altura com ponteiro grosso (dedo).

export const LARGURA_MAXIMA_CELULAR = 760;
export const ALTURA_MAXIMA_CELULAR_DEITADO = 500;

/** Consulta de mídia que o app usa (App.jsx). Mesmos limites de ehModoCelular. */
export const CONSULTA_MODO_CELULAR =
  `(max-width: ${LARGURA_MAXIMA_CELULAR}px), (pointer: coarse) and (max-height: ${ALTURA_MAXIMA_CELULAR_DEITADO}px)`;

/**
 * @param {{ largura: number, altura: number, toqueGrosso: boolean }} tela
 * @returns {boolean} true quando a tela deve usar o modo celular
 */
export function ehModoCelular({ largura, altura, toqueGrosso }) {
  if (largura <= LARGURA_MAXIMA_CELULAR) return true;
  return Boolean(toqueGrosso) && altura <= ALTURA_MAXIMA_CELULAR_DEITADO;
}
