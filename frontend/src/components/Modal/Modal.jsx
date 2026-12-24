import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import './Modal.css';

// Elementos que recebem foco pelo teclado (para prender o Tab dentro do modal).
const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * Modal acessível e reutilizável.
 *
 * - title: título (vira o nome do diálogo para leitores de tela).
 * - onClose: chamado pelo botão X, pela tecla Esc e (se closeOnBackdrop) ao clicar fora.
 * - footer: área fixa embaixo (botões); o conteúdo (children) rola se for grande.
 * - role: 'dialog' (padrão) ou 'alertdialog' (aviso que interrompe o usuário).
 * - describedBy: id do elemento com o texto principal (lido junto com o título).
 * - size: 'default' | 'wide'.
 *
 * Comportamentos: fundo desfocado, X no canto superior direito, foco vai para o modal ao abrir
 * e volta ao elemento anterior ao fechar, Tab/Shift+Tab ficam dentro do modal,
 * a rolagem da página fica travada, renderiza em um portal (fora do #root).
 *
 * Os widgets VLibras/Seeb NÃO são bloqueados (não usamos o <dialog> nativo nem "inert"),
 * para continuarem clicáveis com o modal aberto; veja --z-modal em variables.css.
 */
export default function Modal({
  open = true,
  title,
  onClose,
  children,
  footer,
  role = 'dialog',
  size = 'default',
  closeOnBackdrop = true,
  describedBy,
}) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const pressStartedOnBackdrop = useRef(false);

  // Mantém sempre a versão mais recente de onClose, sem recriar os listeners a cada render.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return undefined;

    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden'; // trava a rolagem da página
    dialogRef.current?.focus(); // leitores de tela anunciam título e descrição

    function handleEscape(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current?.();
      }
    }
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = previousOverflow;

      // Devolve o foco para quem o tinha antes de abrir.
      if (
        previouslyFocused instanceof HTMLElement &&
        previouslyFocused !== document.body &&
        document.contains(previouslyFocused)
      ) {
        previouslyFocused.focus();
      }
    };
  }, [open]);

  // Prende o Tab dentro do modal.
  function handleKeyDown(event) {
    if (event.key !== 'Tab') return;

    const dialog = dialogRef.current;
    const items = [...dialog.querySelectorAll(FOCUSABLE_SELECTOR)].filter(
      (element) => element.getClientRects().length > 0, // só elementos visíveis
    );

    if (items.length === 0) {
      event.preventDefault();
      dialog.focus();
      return;
    }

    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;

    if (event.shiftKey && (active === first || active === dialog)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  if (!open) return null;

  return createPortal(
    // O clique só fecha se COMEÇOU e TERMINOU no fundo (evita fechar ao arrastar uma seleção de texto).
    <div
      className="modal-backdrop"
      onPointerDown={(event) => {
        pressStartedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onPointerUp={(event) => {
        if (closeOnBackdrop && pressStartedOnBackdrop.current && event.target === event.currentTarget) {
          onCloseRef.current?.();
        }
        pressStartedOnBackdrop.current = false;
      }}
    >
      <div
        ref={dialogRef}
        className={`modal modal--${size}`}
        role={role}
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={describedBy}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
      >
        <header className="modal__header">
          <h2 id={titleId} className="modal__title">
            {title}
          </h2>
          <button type="button" className="modal__close" aria-label="Fechar" onClick={() => onCloseRef.current?.()}>
            <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </header>

        <div className="modal__body">{children}</div>

        {footer && <footer className="modal__footer">{footer}</footer>}
      </div>
    </div>,
    document.body,
  );
}