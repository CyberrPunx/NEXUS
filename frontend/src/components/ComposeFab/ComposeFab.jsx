import { Megaphone, MessageCircle, SquarePen } from 'lucide-react';
import { useComposer } from '../../contexts/ComposerContext.jsx';
import './ComposeFab.css';

/**
 * Botão flutuante. Em geral cria uma postagem (só no celular; no tablet e desktop o menu lateral tem o
 * botão de "Postar"); na página de uma postagem vira "Comentar" (abre a janela de comentário).
 *
 * No Mural de Avisos (e na página de um aviso) as páginas registram o que o botão faz:
 * - 'notice': administrador. "Criar aviso", visível no celular E no tablet.
 * - 'hidden': demais usuários. Sem botão.
 */
export default function ComposeFab() {
  const { openComposer, openNoticeComposer, commentHandler, fab } = useComposer();

  if (fab === 'hidden') return null;

  if (fab === 'notice') {
    return (
      <button type="button" className="compose-fab compose-fab--notice" aria-label="Criar aviso" onClick={openNoticeComposer}>
        <Megaphone aria-hidden="true" focusable="false" size={26} />
      </button>
    );
  }

  if (commentHandler) {
    return (
      <button type="button" className="compose-fab" aria-label="Comentar" onClick={commentHandler}>
        <MessageCircle aria-hidden="true" focusable="false" size={26} />
      </button>
    );
  }

  return (
    <button type="button" className="compose-fab" aria-label="Criar postagem" onClick={openComposer}>
      <SquarePen aria-hidden="true" focusable="false" size={26} />
    </button>
  );
}
