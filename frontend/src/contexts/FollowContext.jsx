import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { followUser, parseUserError, unfollowUser } from '../services/userService.js';

const FollowContext = createContext(null);

/**
 * Guarda o que a pessoa acabou de seguir / deixar de seguir NESTA sessão, para que todos os
 * lugares da tela concordem (o menu da postagem, o menu dos comentários e a lista de curtidas
 * mostram o mesmo "Seguir/Seguindo" para a mesma pessoa, sem recarregar).
 *
 * - isFollowing(id, valorDoServidor): o valor guardado aqui, se houver; senão o que o servidor mandou.
 * - toggle(id, atual): segue/deixa de seguir com resposta imediata (otimista), volta atrás se o
 *   servidor recusar e ignora cliques repetidos enquanto a chamada anterior não terminou.
 *   Devolve { ok, following } ou { ok: false, message } (ou { ok: false, skipped: true }).
 * Vive dentro da moldura do app (AppLayout): ao sair da conta, tudo é descartado.
 */
export function FollowProvider({ children }) {
  const [overrides, setOverrides] = useState({});
  const [busy, setBusy] = useState({});
  const busyRef = useRef({});

  const isFollowing = useCallback((id, serverValue) => (id in overrides ? overrides[id] : Boolean(serverValue)), [overrides]);
  const isBusy = useCallback((id) => Boolean(busy[id]), [busy]);

  const toggle = useCallback(async (id, current) => {
    if (busyRef.current[id]) return { ok: false, skipped: true };
    busyRef.current[id] = true;
    setBusy((b) => ({ ...b, [id]: true }));
    setOverrides((o) => ({ ...o, [id]: !current })); // otimista
    try {
      const result = await (current ? unfollowUser(id) : followUser(id));
      setOverrides((o) => ({ ...o, [id]: Boolean(result.seguindo) }));
      return { ok: true, following: Boolean(result.seguindo) };
    } catch (err) {
      setOverrides((o) => ({ ...o, [id]: current }));
      return { ok: false, message: parseUserError(err) };
    } finally {
      busyRef.current[id] = false;
      setBusy((b) => ({ ...b, [id]: false }));
    }
  }, []);

  const value = useMemo(() => ({ isFollowing, isBusy, toggle }), [isFollowing, isBusy, toggle]);
  return <FollowContext.Provider value={value}>{children}</FollowContext.Provider>;
}

export function useFollow() {
  const context = useContext(FollowContext);
  if (!context) throw new Error('useFollow deve ser usado dentro de <FollowProvider>');
  return context;
}
