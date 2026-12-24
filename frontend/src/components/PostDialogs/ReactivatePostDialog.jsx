import { useEffect, useId, useRef, useState } from 'react';
import { parsePostError, reactivatePost } from '../../services/postService.js';
import Modal from '../Modal/Modal.jsx';
import './PostDialogs.css';

// Mesmos limites do servidor (a mesma regra da suspensão).
const REASON_MIN = 10;
const REASON_MAX = 1000;

const clean = (value) => value.replace(/\s+/g, ' ').trim();

/**
 * Reativar uma postagem suspensa (só administrador): pede a justificativa, que fica registrada no
 * histórico de moderação. A postagem volta ao feed e ao perfil do autor.
 *
 * - onDone(): a postagem foi reativada (ou já tinha sido, por outro administrador).
 * - onGone(): a postagem não existe mais (o autor a excluiu).
 */
export default function ReactivatePostDialog({ post, onClose, onDone, onGone }) {
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const areaRef = useRef(null);
  const areaId = useId();
  const helpId = useId();
  const errorId = useId();
  const textId = useId();
  const formId = `reactivate-form-${areaId}`;

  useEffect(() => {
    const timer = setTimeout(() => areaRef.current?.focus(), 80);
    return () => clearTimeout(timer);
  }, []);

  const cleaned = clean(reason);

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    setFormError('');
    setFieldError('');
    if (cleaned.length < REASON_MIN) {
      setFieldError(cleaned ? `A justificativa deve ter no mínimo ${REASON_MIN} caracteres.` : 'Escreva a justificativa.');
      areaRef.current?.focus();
      return;
    }
    setSaving(true);
    try {
      await reactivatePost(post.id, cleaned);
      onDone();
    } catch (err) {
      const { message, code, fieldErrors } = parsePostError(err);
      if (code === 'POST_NOT_SUSPENDED') {
        onDone(); // outro administrador já reativou: a tela só precisa se atualizar
        return;
      }
      if (code === 'POST_NOT_FOUND') {
        onGone();
        return;
      }
      if (fieldErrors.justificativa) setFieldError(fieldErrors.justificativa);
      else setFormError(message);
      setSaving(false);
    }
  }

  const close = () => {
    if (!saving) onClose();
  };

  return (
    <Modal
      title="Reativar postagem?"
      describedBy={textId}
      closeOnBackdrop={false}
      onClose={close}
      footer={
        <div className="dialog__actions">
          <button type="button" className="dialog__btn" onClick={close} disabled={saving}>
            Cancelar
          </button>
          <button type="submit" form={formId} className="dialog__btn dialog__btn--primary" disabled={saving}>
            {saving ? 'Reativando...' : 'Reativar postagem'}
          </button>
        </div>
      }
    >
      <form id={formId} className="dialog__form" onSubmit={handleSubmit} noValidate>
        <p id={textId} className="dialog__text">
          A postagem de @{post.autor?.username ?? 'usuário'} volta a aparecer no feed e no perfil, e os alunos
          voltam a poder abri-la. A justificativa fica registrada no histórico de moderação.
        </p>

        <label className="dialog__label" htmlFor={areaId}>
          Justificativa
        </label>
        <textarea
          id={areaId}
          ref={areaRef}
          className="dialog__textarea"
          rows={4}
          maxLength={REASON_MAX}
          value={reason}
          disabled={saving}
          aria-invalid={fieldError ? 'true' : undefined}
          aria-describedby={fieldError ? `${helpId} ${errorId}` : helpId}
          onChange={(event) => {
            setReason(event.target.value);
            setFieldError('');
          }}
        />
        <div className="dialog__row">
          <p id={helpId} className="dialog__help">
            Mínimo de {REASON_MIN} caracteres.
          </p>
          <p className="dialog__help" aria-hidden="true">
            {reason.length}/{REASON_MAX}
          </p>
        </div>

        {fieldError && (
          <p id={errorId} className="dialog__error" role="alert">
            {fieldError}
          </p>
        )}
        {formError && (
          <p className="dialog__error" role="alert">
            {formError}
          </p>
        )}
      </form>
    </Modal>
  );
}
