// Acesso seguro ao armazenamento do navegador (card #129).
// Com cookies ou armazenamento bloqueados, ler window.localStorage já lança erro (SecurityError), e o app
// ficaria em tela de erro logo na abertura. Aqui o acesso é testado uma vez; se falhar, usa uma cópia só
// em memória (some ao recarregar a página), e o app segue funcionando com a sessão aberta.

/** Cópia em memória com a mesma forma do localStorage (getItem, setItem, removeItem). */
export function criarArmazenamentoEmMemoria() {
  const dados = new Map();
  return {
    getItem: (chave) => (dados.has(chave) ? dados.get(chave) : null),
    setItem: (chave, valor) => { dados.set(chave, String(valor)); },
    removeItem: (chave) => { dados.delete(chave); },
  };
}

// Uma só cópia em memória por página: cada chamada precisa enxergar o que a anterior gravou.
let memoriaCompartilhada = null;
function memoriaUnica() {
  memoriaCompartilhada ??= criarArmazenamentoEmMemoria();
  return memoriaCompartilhada;
}

/**
 * Devolve o localStorage do navegador se ele funcionar; senão, a cópia em memória.
 * @param {object} escopo objeto global (globalThis no app; um falso nos testes)
 */
export function armazenamentoLocal(escopo = globalThis) {
  try {
    const armazenamento = escopo.localStorage;
    if (!armazenamento) return memoriaUnica();
    const chaveTeste = '__rm_teste_armazenamento__';
    armazenamento.setItem(chaveTeste, '1');
    armazenamento.removeItem(chaveTeste);
    return armazenamento;
  } catch {
    return memoriaUnica();
  }
}
