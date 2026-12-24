import { useEffect, useId, useRef } from 'react';
import Button from '../Button/Button.jsx';
import Modal from '../Modal/Modal.jsx';
import './ReactivateAccountModal.css';

/**
 * Aviso de conta desativada, na tela de Login, com a escolha de reativar.
 *
 * - message: texto vindo do servidor ("Sua conta está desativada. Você pode reativá-la agora.").
 * - busy: reativação em andamento (botões desabilitados, a janela não fecha).
 * - error: erro da tentativa de reativar (rede/servidor); a janela continua aberta para tentar de novo.
 * - onReactivate(): faz a reativação. onClose(): fecha sem reativar.
 *
 * O foco inicial vai para "Cancelar" (o caminho que não muda nada).
 */
export default function ReactivateAccountModal({ message, busy = false, error = '', onReactivate, onClose }) {
  const messageId = useId();
  const cancelRef = useRef(null);

  useEffect(() => {
    const timer = setTimeout(() => cancelRef.current?.focus(), 80); // depois da animação/foco da janela
    return () => clearTimeout(timer);
  }, []);

  const close = () => {
    if (!busy) onClose();
  };

  return (
    <Modal
      title="Conta desativada"
      role="alertdialog"
      describedBy={messageId}
      closeOnBackdrop={!busy}
      onClose={close}
      footer={
        <div className="reactivate__actions">
          <Button type="button" fullWidth loading={busy} onClick={onReactivate}>
            {busy ? 'Reativando...' : 'Reativar conta'}
          </Button>
          <button ref={cancelRef} type="button" className="reactivate__cancel" onClick={close} disabled={busy}>
            Cancelar
          </button>
        </div>
      }
    >
      <p id={messageId} className="modal__text">
        {message}
      </p>
      {error && (
        <p className="auth-alert reactivate__error" role="alert">
          {error}
        </p>
      )}
    </Modal>
  );
}
