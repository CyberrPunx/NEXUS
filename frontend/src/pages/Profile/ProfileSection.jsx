import { Pencil } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState } from 'react';

/**
 * Uma seção do perfil (Sobre mim, Formação, Contato).
 * - Vazia: some para os outros; o dono continua vendo (com uma dica) para poder preencher.
 * - Caneta no canto superior direito: só para o dono (adicionar se está vazia, editar se não).
 */
export function ProfileSection({ title, isOwn, isEmpty, emptyHint, onEdit, children }) {
  const titleId = useId();
  if (isEmpty && !isOwn) return null;

  return (
    <section className="profile-section" aria-labelledby={titleId}>
      <div className="profile-section__top">
        <h2 id={titleId} className="profile-section__title">
          {title}
        </h2>
        {isOwn && (
          <button
            type="button"
            className="profile-section__edit"
            aria-label={`${isEmpty ? 'Adicionar' : 'Editar'} ${title.toLowerCase()}`}
            onClick={onEdit}
          >
            <Pencil aria-hidden="true" focusable="false" size={18} />
          </button>
        )}
      </div>
      {isEmpty ? <p className="profile-section__empty">{emptyHint}</p> : children}
    </section>
  );
}

/**
 * Texto longo mostrado em poucas linhas, com "...ver mais" só quando realmente passa do limite
 * (medido na tela: depende da largura). Quebras de linha do texto são mantidas.
 */
export function ClampedText({ text }) {
  const ref = useRef(null);
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element || expanded) return undefined;
    const measure = () => setOverflowing(element.scrollHeight > element.clientHeight + 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text, expanded]);

  return (
    <>
      <p ref={ref} className={`profile-text${expanded ? ' profile-text--expanded' : ''}`}>
        {text}
      </p>
      {(overflowing || expanded) && (
        <button type="button" className="profile-more" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
          {expanded ? 'ver menos' : '...ver mais'}
        </button>
      )}
    </>
  );
}
