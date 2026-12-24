import { useEffect, useState } from 'react';
import { listAdministrators } from '../services/administratorService.js';

/**
 * Diz se o administrador logado é o PRINCIPAL (o primeiro, de menor id).
 * Usa o campo `podeGerenciarStatus` da lista de administradores (o servidor é quem decide).
 *
 * - enabled: só consulta quando a pessoa é administradora.
 * - Enquanto carrega, e se a consulta falhar, devolve false (o item some em vez de aparecer errado).
 */
export function usePrimaryAdmin(enabled, userId) {
  const [isPrimary, setIsPrimary] = useState(false);

  useEffect(() => {
    if (!enabled) {
      setIsPrimary(false);
      return undefined;
    }

    let cancelled = false;
    listAdministrators()
      .then((data) => {
        if (!cancelled) setIsPrimary(Boolean(data.podeGerenciarStatus));
      })
      .catch(() => {
        if (!cancelled) setIsPrimary(false);
      });

    return () => {
      cancelled = true;
    };
  }, [enabled, userId]);

  return isPrimary;
}
