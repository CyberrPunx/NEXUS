import { useCallback, useEffect, useState } from 'react';
import { followUser, getSuggestions, parseUserError, unfollowUser } from '../services/userService.js';

const PAGE_SIZE = 5; // quantas sugestões aparecem por vez

/**
 * Sugestões de quem seguir (coluna da direita no desktop).
 *
 * status: 'loading' | 'ready' | 'error'
 * Cada item recebe "seguindo" (false ao chegar). Quem a pessoa acabou de seguir continua
 * na lista com o botão "Seguindo" (para poder desfazer); some só ao recarregar a página.
 */
export function useSuggestions() {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('loading');
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [pendingIds, setPendingIds] = useState([]);
  const [reloadKey, setReloadKey] = useState(0);

  // Primeira página (e "Tentar novamente").
  useEffect(() => {
    let cancelled = false;

    getSuggestions({ limite: PAGE_SIZE })
      .then((data) => {
        if (cancelled) return;
        setItems(data.usuarios.map((user) => ({ ...user, seguindo: false })));
        setHasMore(Boolean(data.temMais));
        setStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        setError(parseUserError(err));
        setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const reload = useCallback(() => {
    setStatus('loading');
    setError('');
    setActionError('');
    setReloadKey((key) => key + 1);
  }, []);

  // "Mostrar mais": continua a partir do último usuário exibido (a lista vem do mais novo ao mais antigo).
  const loadMore = useCallback(async () => {
    if (loadingMore || items.length === 0) return;
    setLoadingMore(true);
    setActionError('');
    try {
      const data = await getSuggestions({ limite: PAGE_SIZE, antesDe: items[items.length - 1].id });
      setItems((current) => [...current, ...data.usuarios.map((user) => ({ ...user, seguindo: false }))]);
      setHasMore(Boolean(data.temMais));
    } catch (err) {
      setActionError(parseUserError(err));
    } finally {
      setLoadingMore(false);
    }
  }, [items, loadingMore]);

  // Seguir / deixar de seguir. Só muda o botão depois que o servidor confirma.
  const toggleFollow = useCallback(
    async (user) => {
      if (pendingIds.includes(user.id)) return;
      setPendingIds((ids) => [...ids, user.id]);
      setActionError('');
      try {
        if (user.seguindo) await unfollowUser(user.id);
        else await followUser(user.id);
        setItems((current) =>
          current.map((item) => (item.id === user.id ? { ...item, seguindo: !user.seguindo } : item)),
        );
      } catch (err) {
        setActionError(parseUserError(err));
      } finally {
        setPendingIds((ids) => ids.filter((id) => id !== user.id));
      }
    },
    [pendingIds],
  );

  return { items, status, hasMore, loadingMore, error, actionError, pendingIds, reload, loadMore, toggleFollow };
}
