import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { getNotificationSummary } from '../services/notificationService.js';

const NotificationAlertContext = createContext({ hasNew: false, markSeen: () => {} });

const POLL_MS = 60000;
const keyOf = (userId) => `nexus.notificationsSeen.${userId}`;

function readSeen(userId) {
  try {
    return Number(window.localStorage.getItem(keyOf(userId))) || 0;
  } catch {
    return 0;
  }
}

function writeSeen(userId, value) {
  try {
    window.localStorage.setItem(keyOf(userId), String(value));
  } catch {
    /* sem armazenamento: o sino só volta a apagar ao abrir a página de novo */
  }
}

/**
 * Sino do menu: mostra se há notificação MAIS NOVA que a última que a pessoa viu.
 *
 * O banco não guarda "lida / não lida", então o "último visto" fica no navegador (por pessoa, neste
 * aparelho): ao abrir a página de Notificações, tudo o que existe até aquele momento conta como visto.
 * O servidor só informa o id da notificação mais recente (GET /api/notificacoes/resumo); a checagem
 * se repete a cada minuto e quando a aba do navegador volta ao foco.
 * Falha de rede nunca derruba nada: o sino simplesmente fica como estava.
 */
export function NotificationAlertProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id;
  const [latest, setLatest] = useState(null);
  const [seen, setSeen] = useState(() => readSeen(userId));
  const aliveRef = useRef(true);

  const fetchLatest = useCallback(async () => {
    try {
      const { ultimoId } = await getNotificationSummary();
      return Number(ultimoId) || null;
    } catch {
      return undefined; // não deu para checar
    }
  }, []);

  const refresh = useCallback(async () => {
    const id = await fetchLatest();
    if (aliveRef.current && id !== undefined) setLatest(id);
  }, [fetchLatest]);

  useEffect(() => {
    aliveRef.current = true;
    setSeen(readSeen(userId));
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      aliveRef.current = false;
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [userId, refresh]);

  // Chamado ao abrir a página de Notificações: tudo o que existe agora passa a ser "visto".
  const markSeen = useCallback(async () => {
    const id = await fetchLatest();
    if (!aliveRef.current || id === undefined) return;
    setLatest(id);
    if (id) {
      writeSeen(userId, id);
      setSeen(id);
    }
  }, [fetchLatest, userId]);

  const hasNew = latest !== null && latest > seen;
  const value = useMemo(() => ({ hasNew, markSeen }), [hasNew, markSeen]);
  return <NotificationAlertContext.Provider value={value}>{children}</NotificationAlertContext.Provider>;
}

export function useNotificationAlert() {
  return useContext(NotificationAlertContext);
}
