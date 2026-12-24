import { useCallback, useEffect, useRef, useState } from 'react';
import { createComment, deleteComment, listComments, parsePostError } from '../services/postService.js';

const PAGE_SIZE = 20;

// Junta sem repetir (mantém o que já está na tela e acrescenta só o que é novo).
function mergeById(current, incoming) {
  const seen = new Set(current.map((item) => item.id));
  return [...current, ...incoming.filter((item) => !seen.has(item.id))];
}

/**
 * Comentários de uma postagem (mais recentes primeiro), em páginas de 20.
 *
 * Devolve: { items, total, status ('loading'|'ready'|'error'), error, hasMore, loadingMore,
 *            moreError, reload(), loadMore(), add(texto), remove(comentario) }
 * - add(texto): publica e coloca o comentário no topo; o total passa a ser o do servidor.
 *   Lança o erro da API (quem chama mostra a mensagem junto do campo).
 * - remove(comentario): exclui (só o autor; o servidor confere) e tira da lista; o total passa a ser
 *   o do servidor. Se o comentário já não existe (404), some da lista sem erro. Outros erros são lançados.
 */
export function useComments(postId, initialTotal = 0) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(initialTotal);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState('');

  const busyRef = useRef(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  const load = useCallback(
    async (isFirst) => {
      if (busyRef.current) return;
      busyRef.current = true;
      if (isFirst) {
        setStatus('loading');
        setError('');
      } else {
        setLoadingMore(true);
        setMoreError('');
      }
      try {
        const antesDe = isFirst ? undefined : itemsRef.current.at(-1)?.id;
        const data = await listComments(postId, { antesDe, limite: PAGE_SIZE });
        setItems((current) => mergeById(isFirst ? [] : current, data.comentarios));
        setHasMore(Boolean(data.temMais));
        setTotal(data.total);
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
        busyRef.current = false;
        if (!isFirst) setLoadingMore(false);
      }
    },
    [postId],
  );

  useEffect(() => {
    load(true);
  }, [load]);

  const add = useCallback(
    async (texto) => {
      const { comentario, totalComentarios } = await createComment(postId, texto);
      setItems((current) => [comentario, ...current.filter((item) => item.id !== comentario.id)]);
      setTotal(totalComentarios);
      return comentario;
    },
    [postId],
  );

  const remove = useCallback(
    async (comentario) => {
      try {
        const { totalComentarios } = await deleteComment(postId, comentario.id);
        setTotal(totalComentarios);
      } catch (err) {
        if (parsePostError(err).code !== 'COMMENT_NOT_FOUND') throw err;
        setTotal((current) => Math.max(0, current - 1));
      }
      setItems((current) => current.filter((item) => item.id !== comentario.id));
    },
    [postId],
  );

  return {
    items,
    total,
    status,
    error,
    hasMore,
    loadingMore,
    moreError,
    reload: () => load(true),
    loadMore: () => load(false),
    add,
    remove,
  };
}
