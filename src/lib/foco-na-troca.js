// Foco na troca de tela (card #129). Ao mudar de endereço, o foco vai para o conteúdo principal,
// para o leitor de tela anunciar a tela nova em vez de continuar no menu que foi clicado.

/** true quando a tela mudou de endereço e o foco deve ir para o conteúdo. */
export function deveMoverFocoNaTroca(anterior, atual) {
  return anterior !== atual;
}
