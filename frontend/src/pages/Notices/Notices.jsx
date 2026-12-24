import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import NoticeComposerCard from '../../components/NoticeComposerCard/NoticeComposerCard.jsx';
import NoticeFeed from '../../components/NoticeFeed/NoticeFeed.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useComposer } from '../../contexts/ComposerContext.jsx';
import { useNoticeFab } from '../../hooks/useNoticeFab.js';
import './Notices.css';

/**
 * Mural de Avisos. O primeiro elemento é a caixa de criar aviso (só administradores); abaixo, os avisos
 * publicados, mais novo primeiro. Avisos não têm curtidas, comentários nem "salvar": só compartilhar.
 * Celular e tablet: o botão flutuante também cria o aviso (só administradores).
 */
export default function Notices() {
  const { user } = useAuth();
  const { lastNotice } = useComposer();
  const isAdmin = user?.tipo_usuario === 'ADM';
  useNoticeFab();

  return (
    <>
      <div className="sticky-bar notices__bar">
        <h1 className="notices__title">Mural de Avisos</h1>
      </div>

      {isAdmin && <NoticeComposerCard />}

      <NoticeFeed
        newNotice={lastNotice}
        empty={
          <EmptyState title="Ainda não há avisos">
            {isAdmin ? 'Publique o primeiro aviso para a comunidade.' : 'Quando a administração publicar um aviso, ele aparece aqui.'}
          </EmptyState>
        }
      />
    </>
  );
}
