import { useCallback, useEffect, useRef, useState } from 'react';
import { searchUsers } from '../services/searchService.js';
import { parseUserError } from '../services/userService.js';

const DEBOUNCE_MS = 300; // pausa na digitação antes de buscar

/**
 * Texto da busca como o servidor entende: palavras separadas por espaço e sem o "@" da frente
 * ("  @maria   souza " -> "maria souza"). Vazio = não há o que buscar.
 */
export function normalizeTerm(text) {
  return text
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/^@+/, ''))
    .filter(Boolean)
    .join(' ');
}

const IDLE = { status: 'idle', items: [], hasMore: false, page: 1, error: '' };

/**
 * Busca de perfis enquanto a pessoa digita (com uma pausa de 300 ms), ou na hora ao apertar Enter (flush).
 *
 * Quem usa guarda o campo com { query, setQuery } e mostra o resultado quando `active` for true.
 *
 * status: 'idle' (nada digitado) | 'loading' (esperando a pausa ou o servidor) | 'ready' | 'error'
 * - Respostas atrasadas (de um texto que já mudou) são descartadas: nunca aparece resultado de outra busca.
 * - Enquanto uma nova busca carrega, a lista anterior continua na tela até a resposta chegar.
 * - "Mostrar mais" (loadMore) pede a próxima página do mesmo texto e não repete ninguém.
 */
export function useUserSearch({ delay = DEBOUNCE_MS } = {}) {
  const [query, setQuery] = useState('');
  const [term, setTerm] = useState(''); // texto já "assentado" (depois da pausa)
  const [state, setState] = useState(IDLE);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState('');
  const [retryKey, setRetryKey] = useState(0);
  const generation = useRef(0); // muda a cada busca nova: respostas de gerações antigas são ignoradas

  const normalized = normalizeTerm(query);

  // Pausa na digitação. Apagar tudo limpa na hora.
  useEffect(() => {
    if (!normalized) {
      setTerm('');
      return undefined;
    }
    const timer = setTimeout(() => setTerm(normalized), delay);
    return () => clearTimeout(timer);
  }, [normalized, delay]);

  // Primeira página do texto atual (e "Tentar novamente").
  useEffect(() => {
    generation.current += 1;
    const mine = generation.current;
    setLoadingMore(false);
    setLoadMoreError('');

    if (!term) {
      setState(IDLE);
      return undefined;
    }

    setState((current) => ({ ...current, status: 'loading', error: '' }));
    searchUsers({ q: term, pagina: 1 })
      .then((data) => {
        if (mine !== generation.current) return;
        setState({ status: 'ready', items: data.usuarios, hasMore: Boolean(data.temMais), page: 1, error: '' });
      })
      .catch((err) => {
        if (mine !== generation.current) return;
        setState({ status: 'error', items: [], hasMore: false, page: 1, error: parseUserError(err) });
      });

    return () => {
      generation.current += 1; // sair da tela também invalida a resposta em andamento
    };
  }, [term, retryKey]);

  // Enter: busca já, sem esperar a pausa.
  const flush = useCallback(() => setTerm(normalized), [normalized]);

  const retry = useCallback(() => setRetryKey((key) => key + 1), []);

  const loadMore = useCallback(async () => {
    if (state.status !== 'ready' || !state.hasMore || loadingMore || !term) return;
    const mine = generation.current;
    const page = state.page + 1;
    setLoadingMore(true);
    setLoadMoreError('');
    try {
      const data = await searchUsers({ q: term, pagina: page });
      if (mine !== generation.current) return;
      setState((current) => {
        const known = new Set(current.items.map((user) => user.id));
        return {
          ...current,
          items: [...current.items, ...data.usuarios.filter((user) => !known.has(user.id))],
          hasMore: Boolean(data.temMais),
          page,
        };
      });
    } catch (err) {
      if (mine === generation.current) setLoadMoreError(parseUserError(err));
    } finally {
      if (mine === generation.current) setLoadingMore(false);
    }
  }, [state, loadingMore, term]);

  // Digitou, mas a pausa ainda não terminou: já conta como "carregando".
  const status = !normalized ? 'idle' : normalized !== term ? 'loading' : state.status;

  return {
    query,
    setQuery,
    flush,
    active: normalized !== '',
    term: normalized,
    status,
    items: normalized ? state.items : [],
    hasMore: state.hasMore,
    error: state.error,
    loadingMore,
    loadMoreError,
    retry,
    loadMore,
  };
}
