import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import { postPath } from '../../config/routes.js';
import { listModerationHistory, parseModerationError } from '../../services/moderationService.js';
import { formatDateTime } from '../../utils/formatDate.js';
import SettingsPage from './SettingsPage.jsx';
import './AdminHistory.css';

// Com "Todos" o servidor só intercala as 100 primeiras páginas (veja adminModeracao.validator.js).
const MAX_PAGE_ALL = 100;

const ACTION_LABEL = { SUSPENDER: 'Suspensão', REATIVAR: 'Reativação' };
const fullName = (person) => `${person.nome} ${person.sobrenome}`;
const withUser = (person) => `${fullName(person)} (@${person.username})`;

function Target({ entry }) {
  const { alvo } = entry;
  if (entry.tipo === 'ALUNO') {
    return (
      <p className="adminhistory__target">
        <span className="adminhistory__kind">Aluno</span>{' '}
        {alvo ? withUser(alvo) : 'Aluno removido'}
      </p>
    );
  }
  return (
    <div className="adminhistory__target">
      <p className="adminhistory__target-line">
        <span className="adminhistory__kind">Postagem</span>{' '}
        {alvo.autor ? `de ${withUser(alvo.autor)}` : 'de autor removido'}
      </p>
      <p className="adminhistory__excerpt">{alvo.trecho ?? '(Postagem só com imagem)'}</p>
      <Link className="adminhistory__open" to={postPath(alvo.id)}>
        Abrir postagem
      </Link>
    </div>
  );
}

/**
 * Administração > Histórico de moderação (só administradores; o servidor também confere).
 * Mostra tudo o que os administradores fizeram (suspender e reativar alunos e postagens): quem, quando e por quê.
 */
export default function AdminHistory() {
  const [tipo, setTipo] = useState('');
  const [acao, setAcao] = useState('');
  const [pagina, setPagina] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [data, setData] = useState(null); // última resposta boa (continua na tela durante o recarregamento)

  const tipoId = useId();
  const acaoId = useId();

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    listModerationHistory({ tipo, acao, pagina })
      .then((result) => {
        if (cancelled) return;
        // Página além do fim: volta para a última.
        if (result.registros.length === 0 && result.pagina > result.totalPaginas) {
          setPagina(result.totalPaginas);
          return;
        }
        setData(result);
        setLoadError('');
        setLoading(false);
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(parseModerationError(error).message);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [tipo, acao, pagina, reloadKey]);

  const reload = () => setReloadKey((key) => key + 1);

  function changeFilter(setter) {
    return (event) => {
      setter(event.target.value);
      setPagina(1);
    };
  }

  const hasFilters = Boolean(tipo) || Boolean(acao);
  const entries = data?.registros ?? [];
  const lastReachable = tipo ? Infinity : MAX_PAGE_ALL;
  const capped = data && !tipo && data.totalPaginas > MAX_PAGE_ALL;

  return (
    <SettingsPage title="Histórico de moderação">
      <p className="adminhistory__intro">
        Tudo o que os administradores fizeram: suspensões e reativações de alunos e de postagens, com quem fez, quando e a
        justificativa. Os registros mais recentes aparecem primeiro e não podem ser alterados.
      </p>

      <form className="adminhistory__filters" role="search" onSubmit={(event) => event.preventDefault()}>
        <div className="adminhistory__filter">
          <label htmlFor={tipoId} className="adminhistory__label">
            Tipo
          </label>
          <select id={tipoId} className="adminhistory__input" value={tipo} onChange={changeFilter(setTipo)}>
            <option value="">Todos</option>
            <option value="ALUNO">Alunos</option>
            <option value="POSTAGEM">Postagens</option>
          </select>
        </div>
        <div className="adminhistory__filter">
          <label htmlFor={acaoId} className="adminhistory__label">
            Ação
          </label>
          <select id={acaoId} className="adminhistory__input" value={acao} onChange={changeFilter(setAcao)}>
            <option value="">Todas</option>
            <option value="SUSPENDER">Suspensões</option>
            <option value="REATIVAR">Reativações</option>
          </select>
        </div>
      </form>

      {loadError && (
        <div className="settings-notice settings-notice--error" role="alert">
          {loadError}
          <div className="settings-notice__action">
            <button type="button" className="settings-btn settings-btn--secondary" onClick={reload}>
              Tentar novamente
            </button>
          </div>
        </div>
      )}

      {!data && loading && (
        <p className="adminhistory__status" role="status">
          Carregando…
        </p>
      )}

      {data && (
        <section
          aria-label="Registros de moderação"
          aria-busy={loading}
          className={loading ? 'adminhistory__results adminhistory__results--loading' : 'adminhistory__results'}
        >
          <p className="adminhistory__count" role="status">
            {data.total === 1 ? '1 registro' : `${data.total} registros`}
            {hasFilters ? (data.total === 1 ? ' encontrado' : ' encontrados') : ''}
          </p>

          {entries.length === 0 ? (
            <EmptyState title={hasFilters ? 'Nenhum registro encontrado' : 'Ainda não há registros de moderação'}>
              {hasFilters ? 'Tente outro filtro.' : 'Quando um administrador suspender ou reativar alguém ou uma postagem, aparece aqui.'}
            </EmptyState>
          ) : (
            <ul className="adminhistory__list">
              {entries.map((entry) => (
                <li key={entry.chave} className="adminhistory__item">
                  <div className="adminhistory__head">
                    <span className={`adminhistory__badge adminhistory__badge--${entry.acao.toLowerCase()}`}>
                      {ACTION_LABEL[entry.acao]}
                    </span>
                    <time className="adminhistory__date" dateTime={entry.data}>
                      {formatDateTime(entry.data)}
                    </time>
                  </div>
                  <Target entry={entry} />
                  <p className="adminhistory__by">
                    Por {entry.por ? withUser(entry.por) : 'administrador removido'}
                  </p>
                  <p className="adminhistory__reason">{entry.justificativa}</p>
                </li>
              ))}
            </ul>
          )}

          {capped && data.pagina >= MAX_PAGE_ALL && (
            <p className="adminhistory__hint">Para ver registros mais antigos, filtre por Alunos ou por Postagens.</p>
          )}

          {data.totalPaginas > 1 && (
            <nav className="adminhistory__pager" aria-label="Páginas do histórico">
              <button
                type="button"
                className="settings-btn settings-btn--secondary"
                onClick={() => setPagina(data.pagina - 1)}
                disabled={data.pagina <= 1 || loading}
              >
                Anterior
              </button>
              <span className="adminhistory__pager-text">
                Página {data.pagina} de {data.totalPaginas}
              </span>
              <button
                type="button"
                className="settings-btn settings-btn--secondary"
                onClick={() => setPagina(data.pagina + 1)}
                disabled={data.pagina >= data.totalPaginas || data.pagina >= lastReachable || loading}
              >
                Próxima
              </button>
            </nav>
          )}
        </section>
      )}
    </SettingsPage>
  );
}
