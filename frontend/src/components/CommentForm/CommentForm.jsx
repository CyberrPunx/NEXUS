import { useEffect, useId, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { parsePostError } from '../../services/postService.js';
import Avatar from '../Avatar/Avatar.jsx';
import './CommentForm.css';

// Mesmo limite do servidor (comentario.comentario VARCHAR(300)); o servidor é quem impõe.
export const COMMENT_MAX = 300;

/**
 * Campo "Comente aqui..." com contador e botão "Comentar".
 *
 * - onSubmit(texto): promessa que publica o comentário; se der erro, a mensagem aparece aqui
 *   e o texto digitado é mantido. Quando dá certo, o campo é limpo e onDone() é chamado.
 * - autoFocus: foca o campo ao aparecer (usado na janela de comentário).
 * Ctrl+Enter (ou Cmd+Enter) também envia.
 */
export default function CommentForm({ onSubmit, onDone, autoFocus = false }) {
  const { user } = useAuth();
  const fieldId = useId();
  const errorId = useId();
  const areaRef = useRef(null);
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Espera a animação/foco da janela terminar antes de focar o campo.
  useEffect(() => {
    if (!autoFocus) return undefined;
    const timer = setTimeout(() => areaRef.current?.focus(), 80);
    return () => clearTimeout(timer);
  }, [autoFocus]);

  const canSend = text.trim().length > 0 && !submitting;

  async function handleSubmit(event) {
    event?.preventDefault();
    if (!canSend) return;
    setSubmitting(true);
    setError('');
    try {
      await onSubmit(text.trim());
      setText('');
      onDone?.();
    } catch (err) {
      const { message, fieldErrors } = parsePostError(err);
      setError(fieldErrors.comentario ?? message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) handleSubmit(event);
  }

  return (
    <form className="comment-form" onSubmit={handleSubmit} noValidate>
      <Avatar user={user} size={40} />
      <div className="comment-form__main">
        <label className="sr-only" htmlFor={fieldId}>
          Escreva um comentário
        </label>
        <textarea
          ref={areaRef}
          id={fieldId}
          className="comment-form__field"
          rows={2}
          maxLength={COMMENT_MAX}
          placeholder="Comente aqui..."
          value={text}
          disabled={submitting}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(event) => {
            setText(event.target.value);
            if (error) setError('');
          }}
          onKeyDown={handleKeyDown}
        />
        {error && (
          <p id={errorId} className="comment-form__error" role="alert">
            {error}
          </p>
        )}
        <div className="comment-form__bar">
          <span className="comment-form__counter" aria-hidden="true">
            {text.length}/{COMMENT_MAX}
          </span>
          <button type="submit" className="comment-form__submit" disabled={!canSend}>
            {submitting ? 'Enviando...' : 'Comentar'}
          </button>
        </div>
      </div>
    </form>
  );
}
