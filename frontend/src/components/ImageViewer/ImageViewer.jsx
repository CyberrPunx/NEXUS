import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import './ImageViewer.css';

/**
 * Visualização ampliada de uma imagem (postagens e avisos).
 *
 * - src: endereço da imagem (o mesmo que o cartão já carregou).
 * - alt: texto alternativo da imagem.
 * - onClose: chamado pelo botão X, pela tecla Esc e ao clicar fora da imagem.
 *
 * A imagem aparece inteira, com as proporções originais (sem cortar e sem distorcer), reduzida só
 * o necessário para caber na tela, em pé ou deitada. Imagens pequenas não são esticadas (esticar
 * borraria o texto de um cartaz). O X fica numa faixa própria no alto, para nunca cobrir a imagem.
 *
 * Comportamentos, no mesmo padrão do Modal: foco vai para o botão X ao abrir e volta ao elemento
 * anterior ao fechar, o Tab fica preso no diálogo, a rolagem da página fica travada e tudo
 * renderiza em um portal (fora do #root). Os widgets VLibras/Seeb NÃO são bloqueados.
 */
export default function ImageViewer({ src, alt, onClose }) {
  const closeButtonRef = useRef(null);
  const pressStartedOnBackdrop = useRef(false);

  // Mantém sempre a versão mais recente de onClose, sem recriar os listeners a cada render.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = 'hidden'; // trava a rolagem da página
    closeButtonRef.current?.focus();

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
  }, []);

  // O único elemento focável é o botão X: o Tab nunca sai do diálogo.
  function handleKeyDown(event) {
    if (event.key !== 'Tab') return;
    event.preventDefault();
    closeButtonRef.current?.focus();
  }

  return createPortal(
    // O clique só fecha se COMEÇOU e TERMINOU fora da imagem (arrastar ou dar zoom com os dedos
    // não fecha). Fecha no "click" (e não ao soltar o dedo) para o toque não "vazar" para o cartão.
    <div
      className="image-viewer"
      role="dialog"
      aria-modal="true"
      aria-label="Imagem ampliada"
      tabIndex={-1} // clicar na imagem tira o foco do X; assim o foco continua dentro do diálogo
      onKeyDown={handleKeyDown}
      onPointerDown={(event) => {
        pressStartedOnBackdrop.current = event.target === event.currentTarget;
      }}
      onClick={(event) => {
        if (pressStartedOnBackdrop.current && event.target === event.currentTarget) {
          onCloseRef.current?.();
        }
        pressStartedOnBackdrop.current = false;
      }}
    >
      <button
        ref={closeButtonRef}
        type="button"
        className="image-viewer__close"
        aria-label="Fechar imagem ampliada"
        onClick={() => onCloseRef.current?.()}
      >
        <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>

      <img className="image-viewer__img" src={src} alt={alt} decoding="async" draggable="false" />
    </div>,
    document.body,
  );
}
