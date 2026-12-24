import { useAuth } from '../../contexts/AuthContext.jsx';
import { useComposer } from '../../contexts/ComposerContext.jsx';
import Avatar from '../Avatar/Avatar.jsx';
import './PostComposerCard.css';

/**
 * Área "O que temos para hoje?" no topo da Página Inicial.
 * É só a porta de entrada: clicar abre a janela de nova postagem.
 */
export default function PostComposerCard() {
  const { user } = useAuth();
  const { openComposer } = useComposer();

  return (
    <div className="composer-card">
      <Avatar user={user} size={44} />
      <button type="button" className="composer-card__prompt" onClick={openComposer}>
        O que temos para hoje?
      </button>
      <button type="button" className="composer-card__action" onClick={openComposer}>
        Postar
      </button>
    </div>
  );
}
