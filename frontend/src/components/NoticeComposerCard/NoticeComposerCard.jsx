import { useAuth } from '../../contexts/AuthContext.jsx';
import { useComposer } from '../../contexts/ComposerContext.jsx';
import Avatar from '../Avatar/Avatar.jsx';
import '../PostComposerCard/PostComposerCard.css';

/**
 * Área "Publique um aviso" no topo do Mural (só administradores; a página decide quando mostrar).
 * É só a porta de entrada: clicar abre a janela de novo aviso.
 */
export default function NoticeComposerCard() {
  const { user } = useAuth();
  const { openNoticeComposer } = useComposer();

  return (
    <div className="composer-card">
      <Avatar user={user} size={44} />
      <button type="button" className="composer-card__prompt" onClick={openNoticeComposer}>
        Qual é o aviso de hoje?
      </button>
      <button type="button" className="composer-card__action" onClick={openNoticeComposer}>
        Avisar
      </button>
    </div>
  );
}
