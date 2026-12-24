// Caminho interno seguro para navegar (M12, auditoria: open redirect). Um valor que vem do servidor ou da URL
// só vira destino se for um caminho deste site: começa com uma única "/", sem contrabarra em nenhum lugar e sem
// caractere de controle (o navegador apaga tab e quebra de linha, então "/\t/x" viraria "//x").
// Função pura, sem React.

/** Caractere de controle (ASCII 0 a 31 e 127): o navegador o apaga ao montar o endereço. */
function temControle(texto) {
  return [...texto].some((letra) => {
    const codigo = letra.charCodeAt(0);
    return codigo < 32 || codigo === 127;
  });
}

function ehCaminhoInterno(texto) {
  if (!texto.startsWith('/') || texto.startsWith('//')) return false;
  if (texto.includes('\\')) return false;
  return !temControle(texto);
}

/** Devolve o próprio valor se for caminho interno; senão, a reserva (padrão: a página inicial "/"). */
export function caminhoInterno(valor, reserva = '/') {
  return typeof valor === 'string' && ehCaminhoInterno(valor) ? valor : reserva;
}
