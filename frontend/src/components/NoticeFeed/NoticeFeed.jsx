import { useCallback, useEffect, useRef, useState } from 'react';
import { useNow } from '../../hooks/useNow.js';
import { listNotices, parseNoticeError } from '../../services/noticeService.js';
import NoticeCard from '../NoticeCard/NoticeCard.jsx';
import '../PostFeed/PostFeed.css';

const PAGE_SIZE = 10;

// Junta sem repetir: mantém o que já está na tela e acrescenta só o que é novo, na ordem recebida.
function mergeById(current, incoming) {
  const seen = new Set(current.map((notice) => notice.id));
  return [...current, ...incoming.filter((notice) => !seen.has(notice.id))];
}

/**
 * Mural: lista de avisos com carregamento por páginas (rolagem infinita), mesmo funcionamento do
 * feed de postagens.
 *
 * - empty: o que mostrar quando não há nenhum aviso.
 * - newNotice: { notice, at } do aviso que o administrador acabou de publicar; entra no topo na hora
 *   (só vale se foi publicado DEPOIS que o mural abriu).
 * - Excluir um aviso tira o cartão da lista na hora.
 */
export default function NoticeFeed({ empty, newNotice }) {
  const now = useNow();
  const [notices, setNotices] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState('');

  const mountedAt = useRef(Date.now());
  const loadingRef = useRef(false); // evita duas buscas ao mesmo tempo
  const sentinelRef = useRef(null);
  const noticesRef = useRef(notices);
  noticesRef.current = notices;

  const load = useCallback(async (isFirst) => {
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
      const antesDe = isFirst ? undefined : noticesRef.current.at(-1)?.id;
      const data = await listNotices({ antesDe, limite: PAGE_SIZE });
      setNotices((current) => mergeById(current, data.avisos));
      setHasMore(Boolean(data.temMais));
      if (isFirst) setStatus('ready');
    } catch (err) {
      const { message } = parseNoticeError(err);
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
  }, []);

  // Primeira página ao abrir.
  useEffect(() => {
    load(true);
  }, [load]);

  // Aviso recém-publicado entra no topo (sem recarregar a lista).
  useEffect(() => {
    if (!newNotice || newNotice.at < mountedAt.current) return;
    setNotices((current) => (current.some((item) => item.id === newNotice.notice.id) ? current : [newNotice.notice, ...current]));
  }, [newNotice]);

  const removeNotice = useCallback((notice) => setNotices((current) => current.filter((item) => item.id !== notice.id)), []);

  // Se a lista ficou vazia por causa de exclusões mas ainda há mais no servidor, busca a próxima.
  useEffect(() => {
    if (status === 'ready' && notices.length === 0 && hasMore && !moreError) load(false);
  }, [status, notices.length, hasMore, moreError, load]);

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
  }, [canAutoLoad, load, notices.length]);

  if (status === 'loading') {
    return (
      <div className="feed" aria-busy="true">
        <p className="sr-only" role="status">
          Carregando avisos...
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

  if (notices.length === 0) return hasMore && !moreError ? null : (empty ?? null);

  return (
    <section className="feed" aria-label="Avisos">
      {notices.map((notice) => (
        <NoticeCard key={notice.id} notice={notice} now={now} onDeleted={removeNotice} />
      ))}

      {hasMore && !moreError && <div ref={sentinelRef} className="feed__sentinel" aria-hidden="true" />}

      {loadingMore && (
        <p className="feed__loading" role="status">
          Carregando mais avisos...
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
