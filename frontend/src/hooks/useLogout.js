import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext.jsx';
import { ROUTES } from '../config/routes.js';

/**
 * Encerra a sessão e volta ao login.
 * Fica em um hook para o botão "Sair" temporário do menu e, depois,
 * a tela de Configurações usarem exatamente a mesma lógica.
 */
export function useLogout() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  return useCallback(async () => {
    await logout();
    navigate(ROUTES.login, { replace: true });
  }, [logout, navigate]);
}
