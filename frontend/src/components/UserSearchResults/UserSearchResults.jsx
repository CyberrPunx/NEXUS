import { useState } from 'react';
import { Link } from 'react-router-dom';
import { profilePath } from '../../config/routes.js';
import { useFollow } from '../../contexts/FollowContext.jsx';
import Avatar from '../Avatar/Avatar.jsx';
import './UserSearchResults.css';

/**
 * Resultados da busca de perfis (veja useUserSearch). Cada resultado leva ao perfil e tem o botão
 * Seguir/Seguindo (mesmo estado compartilhado das postagens: FollowContext).
 *
 * Alunos suspensos não aparecem na busca (o servidor os deixa de fora).
 */
export default function UserSearchResults({ search }) {
  const { term, status, items, hasMore, error, loadingMore, loadMoreError, retry, loadMore } = search;
  const { isFollowing, isBusy, toggle } = useFollow();
  const [actionError, setActionError] = useState('');

  async function handleToggle(user, current) {
    setActionError('');
    const result = await toggle(user.id, current);
    if (!result.ok && !result.skipped) setActionError(result.message);
  }

  if (status === 'idle') return null;

  const stale = status === 'loading' && items.length > 0; // lista da busca anterior, esperando a nova

  return (
    <section className="user-results" aria-labelledby="user-results-title">
      <h2 id="user-results-title" className="user-results__title">
        Resultados da busca
      </h2>

      {status === 'loading' && items.length === 0 && (
        <p className="user-results__message" role="status">
          Buscando...
        </p>
      )}

      {status === 'error' && (
        <div className="user-results__message">
          <p role="alert">{error}</p>
          <button type="button" className="user-results__link" onClick={retry}>
            Tentar novamente
          </button>
        </div>
      )}

      {status === 'ready' && items.length === 0 && (
        <p className="user-results__message" role="status">
          Nenhum perfil encontrado para “{term}”.
        </p>
      )}

      {items.length > 0 && (
        <>
          {status === 'ready' && (
            <p className="sr-only" role="status">
              {items.length} {items.length === 1 ? 'perfil encontrado' : 'perfis encontrados'}
              {hasMore ? ' até agora' : ''}.
            </p>
          )}
          <ul className={`user-results__list${stale ? ' user-results__list--stale' : ''}`} aria-busy={stale}>
            {items.map((user) => {
              const fullName = `${user.nome} ${user.sobrenome}`;
              const following = isFollowing(user.id, user.seguindo);
              const busy = isBusy(user.id);
              return (
                <li key={user.id} className="user-results__item">
                  <Link to={profilePath(user.username)} className="user-results__profile" aria-label={`Ver perfil de ${fullName}`}>
                    <Avatar user={user} size={44} />
                    <span className="user-results__info">
                      <span className="user-results__name">{fullName}</span>
                      <span className="user-results__username">@{user.username}</span>
                      {user.tipo_usuario === 'ADM' && <span className="user-results__role">Administração</span>}
                    </span>
                  </Link>
                  <button
                    type="button"
                    className={`user-results__follow${following ? ' user-results__follow--following' : ''}`}
                    aria-label={following ? `Deixar de seguir ${fullName}` : `Seguir ${fullName}`}
                    disabled={busy}
                    onClick={() => handleToggle(user, following)}
                  >
                    {following ? 'Seguindo' : 'Seguir'}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {(actionError || loadMoreError) && (
        <p className="user-results__message user-results__message--error" role="alert">
          {actionError || loadMoreError}
        </p>
      )}

      {status === 'ready' && hasMore && (
        <button type="button" className="user-results__more" onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? 'Carregando...' : 'Mostrar mais'}
        </button>
      )}
    </section>
  );
}
