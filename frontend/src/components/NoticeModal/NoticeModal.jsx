import { useId } from 'react';
import Button from '../Button/Button.jsx';
import Modal from '../Modal/Modal.jsx';

/**
 * Modal de aviso (só informa e fecha): conta suspensa, acesso indisponível, etc.
 * Usa role="alertdialog": o leitor de tela anuncia título e mensagem ao abrir.
 */
export default function NoticeModal({ open, title, message, onClose, closeLabel = 'Entendi' }) {
    const messageId = useId();

    return (
        <Modal
            open={open}
            title={title}
            role="alertdialog"
            describedBy={messageId}
            onClose={onClose}
            footer={
                <Button type="button" fullWidth onClick={onClose}>
                    {closeLabel}
                </Button>
            }
        >
            <p id={messageId} className="modal__text">
                {message}
            </p>
        </Modal>
    );
}