import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import './OptionsMenu.css';

/**
 * Menu de opções (botão "⋯") acessível, usado nas postagens e nos comentários.
 *
 * - label: nome do botão para leitores de tela (ex.: "Mais opções da postagem").
 * - items: [{ id, label, icon: Icone, onSelect, danger, checked, disabled }]
 *     `checked` (true/false) transforma o item em marcável (Seguir/Seguindo): é lido como
 *     "marcado / não marcado". `danger` pinta de vermelho (Excluir, Suspender).
 *
 * Teclado: Enter, Espaço ou ↓ abrem; ↑ ↓ Home End movem; Esc fecha e devolve o foco ao botão;
 * Tab fecha. Clicar fora fecha. Se faltar espaço embaixo, o menu abre para cima.
 * Ao escolher um item o foco volta ao botão ANTES de a ação rodar, para que uma janela aberta
 * pela ação devolva o foco ao lugar certo quando fechar.
 * O clique no menu não "vaza" para o elemento de fora (o cartão da postagem abre ao ser clicado).
 */
export default function OptionsMenu({ label, items }) {
  const [open, setOpen] = useState(false);
  const [up, setUp] = useState(false);
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const menuId = useId();
  const triggerId = useId();

  const enabled = () => [...(menuRef.current?.querySelectorAll('[role^="menuitem"]:not(:disabled)') ?? [])];
  const focusItem = (index) => {
    const list = enabled();
    if (list.length === 0) return;
    list[(index + list.length) % list.length].focus();
  };

  function close(returnFocus = true) {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  }

  // Abrir para cima quando não cabe embaixo (medido depois de desenhar, antes de pintar).
  useLayoutEffect(() => {
    if (!open || !menuRef.current || !triggerRef.current) return;
    const trigger = triggerRef.current.getBoundingClientRect();
    const height = menuRef.current.offsetHeight;
    const roomBelow = window.innerHeight - trigger.bottom;
    setUp(roomBelow < height + 12 && trigger.top > height + 12);
  }, [open]);

  // Foco no primeiro item ao abrir.
  useEffect(() => {
    if (open) focusItem(0);
  }, [open]);

  // Clique/toque fora e tecla Esc fecham.
  useEffect(() => {
    if (!open) return undefined;
    function onPointerDown(event) {
      if (!wrapRef.current?.contains(event.target)) setOpen(false);
    }
    function onKeyDown(event) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        close();
      }
    }
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  function handleMenuKeyDown(event) {
    const list = enabled();
    const index = list.indexOf(document.activeElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusItem(index + 1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      focusItem(index - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusItem(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      focusItem(-1);
    } else if (event.key === 'Tab') {
      setOpen(false);
    }
  }

  function select(item) {
    if (item.disabled) return;
    setOpen(false);
    triggerRef.current?.focus();
    item.onSelect?.();
  }

  if (items.length === 0) return null;

  return (
    <div className="options" ref={wrapRef} onClick={(event) => event.stopPropagation()}>
      <button
        ref={triggerRef}
        id={triggerId}
        type="button"
        className={`options__trigger${open ? ' is-open' : ''}`}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>

      {open && (
        <ul
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-labelledby={triggerId}
          className={`options__menu${up ? ' options__menu--up' : ''}`}
          onKeyDown={handleMenuKeyDown}
        >
          {items.map((item) => {
            const Icon = item.icon;
            const checkable = typeof item.checked === 'boolean';
            return (
              <li key={item.id} role="none">
                <button
                  type="button"
                  role={checkable ? 'menuitemcheckbox' : 'menuitem'}
                  aria-checked={checkable ? item.checked : undefined}
                  className={`options__item${item.danger ? ' options__item--danger' : ''}`}
                  tabIndex={-1}
                  disabled={item.disabled}
                  onClick={() => select(item)}
                >
                  {Icon && <Icon aria-hidden="true" focusable="false" size={18} />}
                  <span>{item.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
