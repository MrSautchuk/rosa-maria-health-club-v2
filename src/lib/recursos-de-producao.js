// Ações que só existem fora de produção (decisão do Allan, 23/12/2026). Apagar tudo e restaurar a
// demonstração não aparecem no build de produção; o servidor responde 404 nas mesmas rotas.
/**
 * @param {boolean} isProd true no build de produção (import.meta.env.PROD)
 * @returns {boolean} true quando o card Dados (apagar e restaurar) deve aparecer
 */
export function mostrarAcoesDeDados(isProd) {
  return !isProd;
}
