import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { ROUTES } from '../../config/routes.js';
import { getCurrentRule, getErrorMessage } from '../../services/communityRuleService.js';
import { formatDate, formatDateTime } from '../../utils/formatDate.js';
import SettingsPage from './SettingsPage.jsx';
import './Rule.css';

/**
 * Regra da Comunidade (leitura), para todos os usuários.
 * O aluno também vê quando aceitou a regra. Quem edita é só o administrador,
 * em Administração > Regra da Comunidade.
 */
export default function CommunityRule() {
  const { user } = useAuth();
  const isAdmin = user?.tipo_usuario === 'ADM';

  const [state, setState] = useState({ status: 'loading' });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    getCurrentRule()
      .then((data) => {
        if (!cancelled) setState({ status: 'ready', data });
      })
      .catch((error) => {
        if (!cancelled) setState({ status: 'error', message: getErrorMessage(error) });
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  function retry() {
    setState({ status: 'loading' });
    setReloadKey((key) => key + 1);
  }

  return (
    <SettingsPage title="Regra da Comunidade">
      {state.status === 'loading' && (
        <p className="rule__status" role="status">
          Carregando…
        </p>
      )}

      {state.status === 'error' && (
        <div className="settings-notice settings-notice--error" role="alert">
          {state.message}
          <div className="settings-notice__action">
            <button type="button" className="settings-btn settings-btn--secondary" onClick={retry}>
              Tentar novamente
            </button>
          </div>
        </div>
      )}

      {state.status === 'ready' && !state.data.regra && (
        <EmptyState title="Nenhuma regra cadastrada ainda.">
          {isAdmin ? (
            <>
              Publique a primeira em <Link to={ROUTES.settingsAdminRule}>Administração</Link>.
            </>
          ) : null}
        </EmptyState>
      )}

      {state.status === 'ready' && state.data.regra && (
        <>
          <p className="rule__meta">Versão publicada em {formatDate(state.data.regra.data)}</p>

          {state.data.aceiteEm && (
            <p className="rule__meta">Você aceitou esta regra em {formatDateTime(state.data.aceiteEm)}.</p>
          )}

          <div className="rule__text">{state.data.regra.texto}</div>

          {isAdmin && (
            <p className="rule__meta">
              <Link to={ROUTES.settingsAdminRule}>Publicar nova versão (Administração)</Link>
            </p>
          )}
        </>
      )}
    </SettingsPage>
  );
}
