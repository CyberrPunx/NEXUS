import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { ROUTES } from '../../config/routes.js';

/**
 * Rota que exige acesso liberado.
 *
 * ATENÇÃO: isto é só conforto de interface (evita mostrar uma tela que não funcionaria).
 * A segurança de verdade está no servidor, que recusa qualquer rota protegida
 * de quem não está autenticado, está suspenso ou não aceitou a regra atual.
 */
export default function ProtectedRoute({ children }) {
    const { status, endedReason } = useAuth();
    const location = useLocation();

    // Ainda descobrindo se há sessão (ao recarregar a página)
    if (status === 'checking') {
        return (
            <p role="status" style={{ padding: 24 }}>
                Carregando...
            </p>
        );
    }

    // Sem sessão, ou aluno que ainda não aceitou a regra (o modal da regra aparece no login)
    if (status !== 'authenticated') {
        // Sessão encerrada por conta desativada: o Login explica o motivo (e não volta para a página de antes).
        const state = endedReason ? { accountNotice: endedReason } : { from: location.pathname };
        return <Navigate to={ROUTES.login} replace state={state} />;
    }

    return children;
}