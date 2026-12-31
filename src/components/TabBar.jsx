// Abas acessíveis (WAI-ARIA): role="tablist", setas esquerda/direita, Home e Fim movem o foco e a aba;
// só a aba selecionada fica no Tab (roving tabindex). Os alvos têm no mínimo 44 px (classe .tabs-acessiveis).
// idPrefix é o mesmo nos dois componentes: liga cada aba ao seu painel (aria-controls / aria-labelledby).
import { useRef } from 'react';

/**
 * @param {{ idPrefix: string, label: string, tabs: {id: string, label: string}[], value: string, onChange: (id: string) => void }} props
 */
export function TabBar({ idPrefix, label, tabs, value, onChange }) {
  const refs = useRef({});

  function focusTab(index) {
    const next = tabs[(index + tabs.length) % tabs.length];
    onChange(next.id);
    refs.current[next.id]?.focus();
  }

  function onKeyDown(event, index) {
    if (event.key === 'ArrowRight') { event.preventDefault(); focusTab(index + 1); }
    else if (event.key === 'ArrowLeft') { event.preventDefault(); focusTab(index - 1); }
    else if (event.key === 'Home') { event.preventDefault(); focusTab(0); }
    else if (event.key === 'End') { event.preventDefault(); focusTab(tabs.length - 1); }
  }

  return (
    <div className="tabs tabs-acessiveis" role="tablist" aria-label={label} style={{ marginBottom: 24, overflowX: 'auto' }}>
      {tabs.map((tab, index) => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            ref={(el) => { refs.current[tab.id] = el; }}
            type="button"
            role="tab"
            id={`${idPrefix}-tab-${tab.id}`}
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel-${tab.id}`}
            tabIndex={selected ? 0 : -1}
            className="tab"
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => onKeyDown(event, index)}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

/** Painel de uma aba. Use o mesmo idPrefix do TabBar. */
export function TabPanel({ idPrefix, id, hidden = false, children }) {
  return (
    <div role="tabpanel" hidden={hidden} id={`${idPrefix}-panel-${id}`} aria-labelledby={`${idPrefix}-tab-${id}`} tabIndex={0}>
      {children}
    </div>
  );
}
