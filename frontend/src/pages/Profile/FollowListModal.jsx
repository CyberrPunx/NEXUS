import { useCallback, useEffect, useRef, useState } from 'react';
import Avatar from '../../components/Avatar/Avatar.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import ProfileLink from '../../components/ProfileLink/ProfileLink.jsx';
import { useFollow } from '../../contexts/FollowContext.jsx';
import { listFollowers, listFollowing, parseProfileError } from '../../services/profileService.js';

const TITLES = { seguidores: 'Seguidores', seguindo: 'Seguindo' };
const EMPTY = { seguidores: 'Ainda não há seguidores.', seguindo: 'Ainda não segue ninguém.' };

/**
 * Janela com a lista de seguidores ou de quem a pessoa segue (20 por página, "Carregar mais").
 * Cada pessoa leva ao perfil (e fecha a janela) e tem o botão Seguir / Seguindo, exceto você mesmo.
 * onChanged: chamado quando alguém foi seguido/deixado de seguir aqui dentro (o perfil atualiza os números).
 */
export default function FollowListModal({ username, side, onClose, onChanged }) {
  const follow = useFollow();
  const [users, setUsers] = useState([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');
  const [loadingMore, setLoadingMore] = useState(false);
  const [actionError, setActionError] = useState('');
  const loadingRef = useRef(false);

  const load = useCallback(
    async (nextPage) => {
      if (loadingRef.current) return;
      loadingRef.current = true;
      if (nextPage === 1) setStatus('loading');
      else setLoadingMore(true);
      setError('');
      try {
        const fetcher = side === 'seguidores' ? listFollowers : listFollowing;
        const data = await fetcher(username, { pagina: nextPage });
        setUsers((current) => {
          const seen = new Set(current.map((u) => u.id));
          return [...current, ...data.usuarios.filter((u) => !seen.has(u.id))];
        });
        setPage(nextPage);
        setHasMore(Boolean(data.temMais));
        setStatus('ready');
      } catch (err) {
        setError(parseProfileError(err).message);
        if (nextPage === 1) setStatus('error');
      } finally {
        loadingRef.current = false;
        setLoadingMore(false);
      }
    },
    [username, side],
  );

  useEffect(() => {
    load(1);
  }, [load]);

  async function toggle(user, following) {
    const result = await follow.toggle(user.id, following);
    if (result.ok) {
      setActionError('');
      onChanged?.();
    } else if (!result.skipped) {
      setActionError(result.message);
    }
  }

  return (
    <Modal title={TITLES[side]} onClose={onClose}>
      {status === 'loading' && (
        <p className="follow-list__message" role="status">
          Carregando...
        </p>
      )}

      {status === 'error' && (
        <div className="follow-list__message">
          <p role="alert">{error}</p>
          <button type="button" className="profile__link-button" onClick={() => load(1)}>
            Tentar novamente
          </button>
        </div>
      )}

      {status === 'ready' && users.length === 0 && <p className="follow-list__message">{EMPTY[side]}</p>}

      {users.length > 0 && (
        <ul className="follow-list">
          {users.map((user) => {
            const name = `${user.nome} ${user.sobrenome}`;
            const following = follow.isFollowing(user.id, user.euSigo);
            return (
              <li key={user.id} className="follow-list__item">
                <ProfileLink user={user} decorative className="profile-link--avatar" onNavigate={onClose}>
                  <Avatar user={user} size={44} />
                </ProfileLink>
                <span className="follow-list__who">
                  <ProfileLink user={user} className="follow-list__name" onNavigate={onClose}>
                    {name}
                  </ProfileLink>
                  <ProfileLink user={user} decorative className="follow-list__username" onNavigate={onClose}>
                    @{user.username}
                  </ProfileLink>
                  {user.tipo_usuario === 'ADM' && <span className="follow-list__role">Administração</span>}
                </span>
                {!user.ehEu && (
                  <button
                    type="button"
                    className={`follow-list__follow${following ? ' is-following' : ''}`}
                    aria-pressed={following}
                    aria-label={`${following ? 'Deixar de seguir' : 'Seguir'} ${name}`}
                    disabled={follow.isBusy(user.id)}
                    onClick={() => toggle(user, following)}
                  >
                    {following ? 'Seguindo' : 'Seguir'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {(actionError || (status === 'ready' && error)) && (
        <p className="follow-list__error" role="alert">
          {actionError || error}
        </p>
      )}

      {status === 'ready' && hasMore && (
        <div className="follow-list__footer">
          <button type="button" className="follow-list__more" onClick={() => load(page + 1)} disabled={loadingMore}>
            {loadingMore ? 'Carregando...' : 'Carregar mais'}
          </button>
        </div>
      )}
    </Modal>
  );
}
