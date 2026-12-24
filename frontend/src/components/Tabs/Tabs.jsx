import { useRef } from 'react';
import './Tabs.css';

/**
 * Abas acessíveis (padrão WAI-ARIA): setas ← → (e Home/End) trocam de aba.
 *
 * - tabs: [{ id, label }]
 * - value: id da aba selecionada
 * - onChange(id)
 * - idPrefix: gera os ids "<prefixo>-tab-<id>" e "<prefixo>-panel-<id>"
 *   (o painel de cada aba deve usar o segundo id, com role="tabpanel").
 */
export default function Tabs({ tabs, value, onChange, label, idPrefix }) {
  const buttons = useRef({});

  function handleKeyDown(event, index) {
    let next = null;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = tabs.length - 1;
    if (next === null) return;

    event.preventDefault();
    onChange(tabs[next].id);
    buttons.current[tabs[next].id]?.focus();
  }

  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {tabs.map((tab, index) => {
        const selected = tab.id === value;
        return (
          <button
            key={tab.id}
            ref={(element) => {
              buttons.current[tab.id] = element;
            }}
            id={`${idPrefix}-tab-${tab.id}`}
            type="button"
            role="tab"
            className="tabs__tab"
            aria-selected={selected}
            aria-controls={`${idPrefix}-panel-${tab.id}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.id)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            <span className="tabs__label">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
