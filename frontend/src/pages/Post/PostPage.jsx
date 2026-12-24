import { ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import CommentForm from '../../components/CommentForm/CommentForm.jsx';
import CommentList from '../../components/CommentList/CommentList.jsx';
import CommentModal from '../../components/CommentModal/CommentModal.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import LikesModal from '../../components/LikesModal/LikesModal.jsx';
import PostCard from '../../components/PostCard/PostCard.jsx';
import { ROUTES } from '../../config/routes.js';
import { useComposer } from '../../contexts/ComposerContext.jsx';
import { useComments } from '../../hooks/useComments.js';
import { useNow } from '../../hooks/useNow.js';
import { getPost, parsePostError } from '../../services/postService.js';
import { formatDateTime } from '../../utils/postTime.js';
import './PostPage.css';

/**
 * Página de uma postagem (/postagem/:id).
 *
 * Em todas as larguras: uma coluna (postagem, campo "Comente aqui...", comentários). No desktop a coluna
 * da direita é a das demais páginas (busca e "Descubra novos perfis"), que vem do AppLayout.
 * Ícone de comentário e botão flutuante do celular abrem a janela de comentário;
 * o número de curtidas abre a lista de quem curtiu.
 * O servidor devolve 404 para postagem inexistente, excluída ou suspensa (menos para administrador).
 */
export default function PostPage() {
  const { id } = useParams();
  // `key`: ao trocar de postagem tudo recomeça do zero.
  return <PostPageContent key={id} id={id} />;
}

function PostPageContent({ id }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [state, setState] = useState({ status: 'loading', post: null, message: '' }); // loading | ready | notfound | error

  const load = useCallback(async () => {
    if (!/^\d+$/.test(id)) {
      setState({ status: 'notfound', post: null, message: '' });
      return;
    }
    setState({ status: 'loading', post: null, message: '' });
    try {
      const { postagem } = await getPost(id);
      setState({ status: 'ready', post: postagem, message: '' });
    } catch (err) {
      if (err?.status === 404) setState({ status: 'notfound', post: null, message: '' });
      else setState({ status: 'error', post: null, message: parsePostError(err).message });
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Atualiza a postagem sem mostrar o esqueleto (ex.: depois de suspender, para o aviso aparecer).
  const refresh = useCallback(async () => {
    try {
      const { postagem } = await getPost(id);
      setState({ status: 'ready', post: postagem, message: '' });
    } catch (err) {
      if (err?.status === 404) setState({ status: 'notfound', post: null, message: '' });
    }
  }, [id]);

  // Voltar: à tela anterior (feed, notificações...); se a pessoa abriu o link direto, à Página Inicial.
  function goBack() {
    if (location.key !== 'default') navigate(-1);
    else navigate(ROUTES.home);
  }

  return (
    <>
      <div className="sticky-bar postpage__bar">
        <button type="button" className="postpage__back" aria-label="Voltar" onClick={goBack}>
          <ArrowLeft aria-hidden="true" focusable="false" size={22} />
        </button>
        <h1 className="postpage__title">Postagem</h1>
      </div>

      {state.status === 'loading' && (
        <div aria-busy="true">
          <p className="sr-only" role="status">
            Carregando postagem...
          </p>
          <div className="postpage__skeleton" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </div>
      )}

      {state.status === 'notfound' && (
        <>
          <EmptyState title="Postagem não encontrada">
            Ela pode ter sido excluída ou não estar mais disponível.
          </EmptyState>
          <p className="postpage__center">
            <Link className="postpage__button" to={ROUTES.home}>
              Ir para a Página Inicial
            </Link>
          </p>
        </>
      )}

      {state.status === 'error' && (
        <div className="postpage__center">
          <p role="alert" className="postpage__error-text">
            {state.message}
          </p>
          <button type="button" className="postpage__button" onClick={load}>
            Tentar novamente
          </button>
        </div>
      )}

      {state.status === 'ready' && (
        <PostDetail
          post={state.post}
          onDeleted={() => navigate(ROUTES.home, { replace: true })}
          onSuspended={refresh}
        />
      )}
    </>
  );
}

function PostDetail({ post, onDeleted, onSuspended }) {
  const now = useNow();
  const { registerCommentHandler } = useComposer();
  const comments = useComments(post.id, post.totalComentarios);
  const [commentOpen, setCommentOpen] = useState(false);
  const [likesOpen, setLikesOpen] = useState(false);

  const openComment = useCallback(() => setCommentOpen(true), []);

  // O botão flutuante do celular vira "Comentar" enquanto esta página está aberta.
  useEffect(() => {
    registerCommentHandler(openComment);
    return () => registerCommentHandler(null);
  }, [registerCommentHandler, openComment]);

  const suspended = post.status === 'SUSPENSA';

  // "Ver comentários" do menu: leva até a seção e põe o foco nela (leitores de tela anunciam o título).
  const viewComments = useCallback(() => {
    const title = document.getElementById('comments-title');
    title?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    title?.focus({ preventScroll: true });
  }, []);

  return (
    <div className="postpage__detail">
      <section className="postpage__post" aria-label="Postagem">
        {suspended && (
          <div className="postpage__suspended" role="note">
            <p className="postpage__suspended-title">Postagem suspensa</p>
            <p>Só administradores veem esta postagem. Ela não aparece no feed nem no perfil.</p>
            {post.suspensao && (
              <p>
                {post.suspensao.data ? `Em ${formatDateTime(post.suspensao.data)}. ` : ''}
                Justificativa: {post.suspensao.justificativa}
              </p>
            )}
          </div>
        )}
        <PostCard
          post={post}
          now={now}
          detail
          commentCount={comments.total}
          onComment={openComment}
          onOpenLikes={() => setLikesOpen(true)}
          onViewComments={viewComments}
          onDeleted={onDeleted}
          onSuspended={onSuspended}
        />
      </section>

      <section className="postpage__comments" aria-labelledby="comments-title">
        <h2 id="comments-title" className="postpage__comments-title" tabIndex={-1}>
          Comentários{comments.status === 'ready' || comments.total > 0 ? ` (${comments.total})` : ''}
        </h2>

        <CommentForm onSubmit={comments.add} />

        {comments.status === 'loading' && (
          <p className="postpage__note" role="status">
            Carregando comentários...
          </p>
        )}

        {comments.status === 'error' && (
          <div className="postpage__center">
            <p role="alert" className="postpage__error-text">
              {comments.error}
            </p>
            <button type="button" className="postpage__button" onClick={comments.reload}>
              Tentar novamente
            </button>
          </div>
        )}

        {comments.status === 'ready' && comments.items.length === 0 && (
          <p className="postpage__note">Ainda não há comentários. Seja a primeira pessoa a comentar.</p>
        )}

        {comments.items.length > 0 && <CommentList comments={comments.items} now={now} onDelete={comments.remove} />}

        {comments.moreError && (
          <p role="alert" className="postpage__error-text postpage__center">
            {comments.moreError}
          </p>
        )}
        {comments.status === 'ready' && comments.hasMore && (
          <p className="postpage__center">
            <button type="button" className="postpage__button" onClick={comments.loadMore} disabled={comments.loadingMore}>
              {comments.loadingMore ? 'Carregando...' : comments.moreError ? 'Tentar novamente' : 'Carregar mais comentários'}
            </button>
          </p>
        )}
      </section>

      <CommentModal open={commentOpen} onClose={() => setCommentOpen(false)} onSubmit={comments.add} />
      <LikesModal open={likesOpen} postId={post.id} onClose={() => setLikesOpen(false)} />
    </div>
  );
}
