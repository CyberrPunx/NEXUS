import CommentForm from '../CommentForm/CommentForm.jsx';
import Modal from '../Modal/Modal.jsx';

/**
 * Janela "Comentar": o mesmo campo da página, em uma janela (usada pelo ícone de comentário
 * e pelo botão flutuante do celular). Fecha sozinha quando o comentário é publicado.
 * Clicar fora NÃO fecha (para não perder o texto sem querer); X e Esc fecham.
 */
export default function CommentModal({ open, onClose, onSubmit }) {
  if (!open) return null;
  return (
    <Modal open title="Comentar" onClose={onClose} closeOnBackdrop={false}>
      <CommentForm autoFocus onSubmit={onSubmit} onDone={onClose} />
    </Modal>
  );
}
