import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { ROUTES } from '../../config/routes.js';

/**
 * Envolve as rotas de Administração: quem não é administrador volta para Configurações.
 * Isto só poupa a pessoa de ver uma tela quebrada. A proteção DE VERDADE é do servidor:
 * todas as rotas /api/admin/* respondem 403 para quem não é administrador.
 */
export default function RequireAdmin() {
  const { user } = useAuth();

  if (user?.tipo_usuario !== 'ADM') {
    return <Navigate to={ROUTES.settings} replace />;
  }

  return <Outlet />;
}
