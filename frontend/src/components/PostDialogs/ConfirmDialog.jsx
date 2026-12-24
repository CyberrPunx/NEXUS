import { useEffect, useId, useRef, useState } from 'react';
import { parsePostError } from '../../services/postService.js';
import Modal from '../Modal/Modal.jsx';
import './PostDialogs.css';

/**
 * Confirmação de uma ação que não pode ser desfeita (excluir postagem, excluir comentário).
 *
 * - onConfirm(): promessa que faz a ação. Se der erro, a mensagem aparece aqui e a janela
 *   continua aberta; se der certo, quem chamou fecha a janela (ou ela some junto com o item).
 * - O foco inicial vai para "Cancelar" (o caminho seguro). Não fecha no meio da ação.
 */
export default function ConfirmDialog({ title, children, confirmLabel, busyLabel = 'Excluindo...', onConfirm, onClose }) {
  const textId = useId();
  const cancelRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => cancelRef.current?.focus(), 80); // depois da animação/foco da janela
    return () => clearTimeout(timer);
  }, []);

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      await onConfirm();
    } catch (err) {
      setError(parsePostError(err).message);
      setBusy(false);
    }
  }

  const close = () => {
    if (!busy) onClose();
  };

  return (
    <Modal
      title={title}
      role="alertdialog"
      describedBy={textId}
      closeOnBackdrop={!busy}
      onClose={close}
      footer={
        <div className="dialog__actions">
          <button ref={cancelRef} type="button" className="dialog__btn" onClick={close} disabled={busy}>
            Cancelar
          </button>
          <button type="button" className="dialog__btn dialog__btn--danger" onClick={confirm} disabled={busy}>
            {busy ? busyLabel : confirmLabel}
          </button>
        </div>
      }
    >
      <p id={textId} className="dialog__text">
        {children}
      </p>
      {error && (
        <p className="dialog__error" role="alert">
          {error}
        </p>
      )}
    </Modal>
  );
}
