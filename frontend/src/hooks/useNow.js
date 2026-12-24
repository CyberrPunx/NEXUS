import { useEffect, useState } from 'react';

/** Hora atual (ms) que se atualiza sozinha: faz "32s" virar "1 min" sem recarregar a página. */
export function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);

  return now;
}
