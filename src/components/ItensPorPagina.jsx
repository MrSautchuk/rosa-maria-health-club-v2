// Seletor "Mostrar até": quantos itens a lista mostra por vez. Usa select nativo com rótulo visível.
// A escolha válida e a gravação ficam em src/lib/itens-por-pagina.js; aqui só se mostra e se avisa a tela.
import { useId } from 'react';
import { OPCOES_ITENS_POR_PAGINA } from '../lib/itens-por-pagina.js';

export function ItensPorPagina({ value, onChange }) {
  const id = useId();
  return (
    <div className="itens-por-pagina">
      <label className="field-label" htmlFor={id}>Mostrar até</label>
      <select id={id} className="select itens-por-pagina-select" value={value}
        onChange={(event) => onChange(Number(event.target.value))}>
        {OPCOES_ITENS_POR_PAGINA.map((n) => <option key={n} value={n}>{n} itens</option>)}
      </select>
    </div>
  );
}
