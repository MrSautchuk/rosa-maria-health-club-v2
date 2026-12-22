// Filtros do painel: linha de campos no computador; no celular, recolhidos no botão "Filtrar · n filtros".
// Os campos ficam sempre no DOM (o CSS esconde no celular), então leitores de tela acham os rótulos.
import { useId, useState } from 'react';
import { Filter } from 'lucide-react';
import { filterButtonLabel } from './admin-format.js';

export function AdminFilterBar({ count, onApply, onClear, children }) {
  const [open, setOpen] = useState(false);
  const bodyId = useId();
  return (
    <form className="admin-filters" aria-label="Filtros" noValidate
      onSubmit={(event) => { event.preventDefault(); onApply(); }}>
      <button type="button" className="btn btn-secondary admin-filter-toggle" aria-expanded={open}
        aria-controls={bodyId} onClick={() => setOpen((value) => !value)}>
        <Filter aria-hidden="true" />{filterButtonLabel(count)}
      </button>
      <div id={bodyId} className={`admin-filter-body ${open ? 'is-open' : ''}`}>
        <div className="admin-filter-fields">{children}</div>
        <div className="admin-filter-actions">
          <button type="submit" className="btn btn-primary admin-action">Aplicar filtros</button>
          <button type="button" className="btn btn-secondary admin-action" onClick={onClear}>Limpar filtros</button>
        </div>
      </div>
    </form>
  );
}
