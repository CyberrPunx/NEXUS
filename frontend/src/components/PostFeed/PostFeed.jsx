import { useCallback, useEffect, useRef, useState } from 'react';
import { useNow } from '../../hooks/useNow.js';
import { listPosts, parsePostError } from '../../services/postService.js';
import PostCard from '../PostCard/PostCard.jsx';
import './PostFeed.css';

const PAGE_SIZE = 10;

// Junta sem repetir: mantém o que já está na tela e acrescenta só o que é novo, na ordem recebida.
function mergeById(current, incoming) {
  const seen = new Set(current.map((post) => post.id));
  return [...current, ...incoming.filter((post) => !seen.has(post.id))];
}

/**
 * Lista de postagens com carregamento por páginas (rolagem infinita).
 *
 * - aba: 'recentes' | 'seguindo' | 'salvos' (página Salvos: remover dos salvos tira o cartão da lista na hora).   - autor: username (feed de uma pessoa, para o Perfil).
 * - empty: o que mostrar quando não há nenhuma postagem.
 * - newPost: { post, at } da postagem que a pessoa acabou de publicar; entra no topo na hora
 *   (só vale se foi publicada DEPOIS que este feed abriu e se a aba é "recentes").
 *
 * Para trocar de aba ou de autor, use `key` no componente: a lista recomeça do zero.
 */
export default function PostFeed({ aba, autor, empty, newPost }) {
  const now = useNow();
  const [posts, setPosts] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState('');

  const mountedAt = useRef(Date.now());
  const loadingRef = useRef(false); // evita duas buscas ao mesmo tempo
  const sentinelRef = useRef(null);
  const postsRef = useRef(posts);
  postsRef.current = posts;

  const load = useCallback(
    async (isFirst) => {
      if (loadingRef.current) return;
      loadingRef.current = true;
      if (isFirst) {
        setStatus('loading');
        setError('');
      } else {
        setLoadingMore(true);
        setMoreError('');
      }

      try {
        const antesDe = isFirst ? undefined : postsRef.current.at(-1)?.id;
        const data = await listPosts({ aba, autor, antesDe, limite: PAGE_SIZE });
        setPosts((current) => mergeById(current, data.postagens));
        setHasMore(Boolean(data.temMais));
        if (isFirst) setStatus('ready');
      } catch (err) {
        const { message } = parsePostError(err);
        if (isFirst) {
          setError(message);
          setStatus('error');
        } else {
          setMoreError(message);
        }
      } finally {
        loadingRef.current = false;
        if (!isFirst) setLoadingMore(false);
      }
    },
    [aba, autor],
  );

  // Primeira página ao abrir.
  useEffect(() => {
    load(true);
  }, [load]);

  // Postagem recém-publicada entra no topo (sem recarregar a lista).
  useEffect(() => {
    if (!newPost || aba !== 'recentes' || autor || newPost.at < mountedAt.current) return;
    setPosts((current) => (current.some((post) => post.id === newPost.post.id) ? current : [newPost.post, ...current]));
  }, [newPost, aba, autor]);

  // Excluída, suspensa ou (nos Salvos) removida dos salvos: sai da lista na hora.
  const removePost = useCallback((post) => setPosts((current) => current.filter((item) => item.id !== post.id)), []);

  // Se a lista ficou vazia por causa dessas remoções mas ainda há mais no servidor, busca a próxima.
  useEffect(() => {
    if (status === 'ready' && posts.length === 0 && hasMore && !moreError) load(false);
  }, [status, posts.length, hasMore, moreError, load]);

  // Rolagem infinita: ao chegar perto do fim da lista, busca a próxima página.
  const canAutoLoad = status === 'ready' && hasMore && !moreError;
  useEffect(() => {
    const target = sentinelRef.current;
    if (!canAutoLoad || !target || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) load(false);
      },
      { rootMargin: '400px 0px' },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [canAutoLoad, load, posts.length]);

  if (status === 'loading') {
    return (
      <div className="feed" aria-busy="true">
        <p className="sr-only" role="status">
          Carregando postagens...
        </p>
        {[0, 1, 2].map((item) => (
          <div key={item} className="feed__skeleton" aria-hidden="true">
            <span className="feed__skeleton-avatar" />
            <span className="feed__skeleton-lines">
              <span />
              <span />
              <span />
            </span>
          </div>
        ))}
      </div>
    );
  }

  if (status === 'error') {
    return (
      <div className="feed__message">
        <p role="alert">{error}</p>
        <button type="button" className="feed__button" onClick={() => load(true)}>
          Tentar novamente
        </button>
      </div>
    );
  }

  if (posts.length === 0) return hasMore && !moreError ? null : (empty ?? null);

  return (
    <section className="feed" aria-label="Postagens">
      {posts.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          now={now}
          onDeleted={removePost}
          onSuspended={removePost}
          onUnsaved={aba === 'salvos' ? removePost : undefined}
        />
      ))}

      {hasMore && !moreError && <div ref={sentinelRef} className="feed__sentinel" aria-hidden="true" />}

      {loadingMore && (
        <p className="feed__loading" role="status">
          Carregando mais postagens...
        </p>
      )}

      {moreError && (
        <div className="feed__message">
          <p role="alert">{moreError}</p>
          <button type="button" className="feed__button" onClick={() => load(false)}>
            Tentar novamente
          </button>
        </div>
      )}

      {/* Sem IntersectionObserver (navegador antigo): botão manual */}
      {hasMore && !loadingMore && !moreError && typeof IntersectionObserver === 'undefined' && (
        <div className="feed__message">
          <button type="button" className="feed__button" onClick={() => load(false)}>
            Carregar mais
          </button>
        </div>
      )}
    </section>
  );
}
