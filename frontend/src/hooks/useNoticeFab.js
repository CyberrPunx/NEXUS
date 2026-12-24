import { useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext.jsx';
import { useComposer } from '../contexts/ComposerContext.jsx';

/**
 * Para as páginas do Mural de Avisos: o botão flutuante vira "Criar aviso" para administradores
 * e some para os demais usuários. Ao sair da página, volta ao comportamento normal.
 */
export function useNoticeFab() {
  const { user } = useAuth();
  const { registerFab } = useComposer();
  const isAdmin = user?.tipo_usuario === 'ADM';

  useEffect(() => {
    registerFab(isAdmin ? 'notice' : 'hidden');
    return () => registerFab(null);
  }, [registerFab, isAdmin]);
}
