import { useCallback, useEffect, useRef, useState } from 'react';
import {
  clearNotifications,
  deleteNotification,
  listNotifications,
  parseNotificationError,
} from '../services/notificationService.js';

const PAGE_SIZE = 20;

// Junta sem repetir: mantém o que já está na tela e acrescenta só o que é novo, na ordem recebida.
function mergeById(current, incoming) {
  const seen = new Set(current.map((item) => item.id));
  return [...current, ...incoming.filter((item) => !seen.has(item.id))];
}

/**
 * Lista de notificações de uma aba, com carregamento por páginas e exclusão imediata.
 *
 * - Excluir uma / limpar tudo: a lista muda NA HORA (otimista); se o servidor recusar, a lista volta
 *   ao que era e `actionError` explica. "Já não existe" (404) conta como sucesso.
 * - Troque de aba usando outra `aba` (a lista recarrega do zero).
 * Devolve { items, status, error, hasMore, loadingMore, moreError, actionError, load, remove, clearAll }.
 */
export function useNotifications(aba) {
  const [items, setItems] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState('');
  const [actionError, setActionError] = useState('');

  const itemsRef = useRef(items);
  itemsRef.current = items;
  const cursorRef = useRef(null);
  const loadingRef = useRef(false);
  const abaRef = useRef(aba);
  abaRef.current = aba;
  const generation = useRef(0); // descarta respostas de uma aba que já foi trocada

  const load = useCallback(async (isFirst) => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    const mine = generation.current;
    if (isFirst) {
      setStatus('loading');
      setError('');
    } else {
      setLoadingMore(true);
      setMoreError('');
    }
    try {
      const data = await listNotifications({
        aba: abaRef.current,
        antesDe: isFirst ? undefined : cursorRef.current,
        limite: PAGE_SIZE,
      });
      if (mine !== generation.current) return;
      cursorRef.current = data.proximo ?? data.notificacoes.at(-1)?.id ?? null;
      setItems((current) => mergeById(isFirst ? [] : current, data.notificacoes));
      setHasMore(Boolean(data.temMais));
      if (isFirst) setStatus('ready');
    } catch (err) {
      if (mine !== generation.current) return;
      const { message } = parseNotificationError(err);
      if (isFirst) {
        setError(message);
        setStatus('error');
      } else {
        setMoreError(message);
      }
    } finally {
      loadingRef.current = false;
      if (mine === generation.current && !isFirst) setLoadingMore(false);
    }
  }, []);

  // Trocou de aba (ou abriu a página): começa do zero.
  useEffect(() => {
    generation.current += 1;
    loadingRef.current = false;
    cursorRef.current = null;
    setItems([]);
    setHasMore(false);
    setActionError('');
    setMoreError('');
    setLoadingMore(false);
    load(true);
  }, [aba, load]);

  const remove = useCallback(async (id) => {
    const before = itemsRef.current;
    const index = before.findIndex((item) => item.id === id);
    if (index === -1) return;
    const removed = before[index];
    setActionError('');
    setItems((current) => current.filter((item) => item.id !== id));
    try {
      await deleteNotification(id);
    } catch (err) {
      const { code, message } = parseNotificationError(err);
      if (code === 'NOTIFICATION_NOT_FOUND') return; // já tinha sido apagada em outro lugar
      setItems((current) => {
        if (current.some((item) => item.id === id)) return current;
        const next = [...current];
        next.splice(Math.min(index, next.length), 0, removed);
        return next;
      });
      setActionError(message);
    }
  }, []);

  const clearAll = useCallback(async () => {
    const before = itemsRef.current;
    const hadMore = hasMore;
    setActionError('');
    generation.current += 1; // uma página que ainda estiver chegando não traz as apagadas de volta
    loadingRef.current = false;
    setLoadingMore(false);
    setItems([]);
    setHasMore(false);
    try {
      await clearNotifications();
    } catch (err) {
      setItems(before);
      setHasMore(hadMore);
      setActionError(parseNotificationError(err).message);
    }
  }, [hasMore]);

  return { items, status, error, hasMore, loadingMore, moreError, actionError, load, remove, clearAll };
}
