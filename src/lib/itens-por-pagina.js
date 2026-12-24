// Quantos itens por página a lista de erros mostra (seletor "Mostrar até"). A escolha fica no navegador.
// Valor fora da lista de opções, ou armazenamento bloqueado, cai no padrão. Funções puras: ver tests/itens-por-pagina.test.js.

/** Opções do seletor, em ordem crescente. */
export const OPCOES_ITENS_POR_PAGINA = [5, 10, 25, 50];

/** Padrão quando não há escolha válida gravada. */
export const ITENS_POR_PAGINA_PADRAO = 25;

/** Chave própria no localStorage (padrão rm_*_v1 do app). */
export const CHAVE_ITENS_POR_PAGINA = 'rm_admin_erros_itens_por_pagina_v1';

/** Aceita número ou texto (ex.: "25"). Devolve a opção válida ou o padrão. */
export function validarItensPorPagina(valor) {
  const numero = typeof valor === 'string' ? Number(valor.trim() || NaN) : valor;
  return OPCOES_ITENS_POR_PAGINA.includes(numero) ? numero : ITENS_POR_PAGINA_PADRAO;
}

/** Lê a escolha gravada. Sem valor, valor inválido ou armazenamento bloqueado: padrão. */
export function lerItensPorPagina(storage) {
  try {
    return validarItensPorPagina(storage?.getItem(CHAVE_ITENS_POR_PAGINA));
  } catch {
    return ITENS_POR_PAGINA_PADRAO;
  }
}

/** Contador acima da lista: "Mostrando 1 item" ou "Mostrando N itens". Sem itens, não há texto. */
export function rotuloContador(quantidade) {
  if (!Number.isInteger(quantidade) || quantidade <= 0) return '';
  return quantidade === 1 ? 'Mostrando 1 item' : `Mostrando ${quantidade} itens`;
}

/** Grava a escolha (já validada) e devolve o valor que ficou. Falha de armazenamento é ignorada. */
export function gravarItensPorPagina(storage, valor) {
  const escolhido = validarItensPorPagina(valor);
  try {
    storage?.setItem(CHAVE_ITENS_POR_PAGINA, String(escolhido));
  } catch {
    // sem gravação, a escolha vale só nesta página
  }
  return escolhido;
}
