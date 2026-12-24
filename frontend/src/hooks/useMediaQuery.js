import { useCallback, useSyncExternalStore } from 'react';

/**
 * true quando a tela combina com a media query (ex.: '(min-width: 1100px)'),
 * e atualiza sozinho ao redimensionar a janela ou girar o aparelho.
 * Serve para NÃO montar (nem buscar dados de) partes que o CSS esconderia de qualquer jeito.
 */
export function useMediaQuery(query) {
  const subscribe = useCallback(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    [query],
  );

  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
