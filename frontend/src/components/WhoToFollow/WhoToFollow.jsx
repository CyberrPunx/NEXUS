import { useSuggestions } from '../../hooks/useSuggestions.js';
import Avatar from '../Avatar/Avatar.jsx';
import ProfileLink from '../ProfileLink/ProfileLink.jsx';
import './WhoToFollow.css';

/** Cartão "Descubra novos perfis": começa com 5 sugestões e permite ver mais. */
export default function WhoToFollow() {
  const { items, status, hasMore, loadingMore, error, actionError, pendingIds, reload, loadMore, toggleFollow } =
    useSuggestions();

  return (
    <section className="who" aria-labelledby="who-title">
      <h2 id="who-title" className="who__title">
        Descubra novos perfis
      </h2>

      {status === 'loading' && (
        <p className="who__message" role="status">
          Carregando sugestões...
        </p>
      )}

      {status === 'error' && (
        <div className="who__message">
          <p role="alert">{error}</p>
          <button type="button" className="who__link" onClick={reload}>
            Tentar novamente
          </button>
        </div>
      )}

      {status === 'ready' && items.length === 0 && (
        <p className="who__message">Não há sugestões no momento.</p>
      )}

      {items.length > 0 && (
        <ul className="who__list">
          {items.map((user) => {
            const fullName = `${user.nome} ${user.sobrenome}`;
            const pending = pendingIds.includes(user.id);
            return (
              <li key={user.id} className="who__item">
                <ProfileLink user={user} decorative className="profile-link--avatar">
                  <Avatar user={user} size={44} />
                </ProfileLink>
                <div className="who__info">
                  <p className="who__name">
                    <ProfileLink user={user}>{fullName}</ProfileLink>
                  </p>
                  <p className="who__username">
                    <ProfileLink user={user} decorative>
                      @{user.username}
                    </ProfileLink>
                  </p>
                  {user.tipo_usuario === 'ADM' && <p className="who__role">Administração</p>}
                </div>
                <button
                  type="button"
                  className={`who__follow${user.seguindo ? ' who__follow--following' : ''}`}
                  aria-label={user.seguindo ? `Deixar de seguir ${fullName}` : `Seguir ${fullName}`}
                  disabled={pending}
                  onClick={() => toggleFollow(user)}
                >
                  {user.seguindo ? 'Seguindo' : 'Seguir'}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {actionError && (
        <p className="who__message who__message--error" role="alert">
          {actionError}
        </p>
      )}

      {status === 'ready' && hasMore && (
        <button type="button" className="who__more" onClick={loadMore} disabled={loadingMore}>
          {loadingMore ? 'Carregando...' : 'Mostrar mais'}
        </button>
      )}
    </section>
  );
}
