// Ligação do campo com a dica e com o erro para leitores de tela (card #129, WCAG 1.3.1, 3.3.1, 3.3.2).
// A dica só entra na descrição quando está na tela (some quando há erro); o erro sempre entra e marca aria-invalid.

/**
 * Atributos finais de um campo.
 * @param {{ id: string, hint?: string, error?: string, props?: object }} args
 *   props: atributos que o próprio campo já tinha (aria-describedby é somado, não substituído).
 */
export function propsDoCampo({ id, hint, error, props = {} }) {
  const ajuda = [];
  if (props['aria-describedby']) ajuda.push(props['aria-describedby']);
  if (hint && !error) ajuda.push(`${id}-hint`);
  if (error) ajuda.push(`${id}-err`);
  return {
    ...props,
    'aria-describedby': ajuda.join(' ') || undefined,
    'aria-invalid': error ? 'true' : props['aria-invalid'],
  };
}
