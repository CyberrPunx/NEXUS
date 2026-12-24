import { useCallback, useEffect, useRef, useState } from 'react';
import { listLikes, parsePostError } from '../../services/postService.js';
import { useFollow } from '../../contexts/FollowContext.jsx';
import Avatar from '../Avatar/Avatar.jsx';
import Modal from '../Modal/Modal.jsx';
import ProfileLink from '../ProfileLink/ProfileLink.jsx';
import './LikesModal.css';

/**
 * Janela "Curtidas": quem curtiu a postagem, 30 por página ("Carregar mais"),
 * com botão Seguir / Seguindo ao lado de cada pessoa (exceto a própria).
 */
export default function LikesModal({ open, postId, onClose }) {
  if (!open) return null;
  return (
    <Modal open title="Curtidas" onClose={onClose}>
      <LikesList postId={postId} onClose={onClose} />
    </Modal>
  );
}

function LikesList({ postId, onClose }) {
  const [users, setUsers] = useState([]);
  const [page, setPage] = useState(0); // última página carregada
  const [totalPages, setTotalPages] = useState(1);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [followError, setFollowError] = useState('');
  const follow = useFollow();
  const busyRef = useRef(false);

  const load = useCallback(
    async (nextPage) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setError('');
      if (nextPage === 1) setStatus('loading');
      else setLoadingMore(true);
      try {
        const data = await listLikes(postId, { pagina: nextPage });
        setUsers((current) => {
          const seen = new Set(current.map((user) => user.id));
          return [...current, ...data.usuarios.filter((user) => !seen.has(user.id))];
        });
        setPage(data.pagina);
        setTotalPages(data.totalPaginas);
        setStatus('ready');
      } catch (err) {
        setError(parsePostError(err).message);
        if (nextPage === 1) setStatus('error');
      } finally {
        busyRef.current = false;
        setLoadingMore(false);
      }
    },
    [postId],
  );

  useEffect(() => {
    load(1);
  }, [load]);

  async function toggleFollow(user) {
    setFollowError('');
    const result = await follow.toggle(user.id, follow.isFollowing(user.id, user.seguindo));
    if (!result.ok && !result.skipped) setFollowError(result.message);
  }

  if (status === 'loading') {
    return (
      <p className="likes__message" role="status">
        Carregando...
      </p>
    );
  }

  if (status === 'error') {
    return (
      <div className="likes__message">
        <p role="alert">{error}</p>
        <button type="button" className="likes__more" onClick={() => load(1)}>
          Tentar novamente
        </button>
      </div>
    );
  }

  if (users.length === 0) {
    return <p className="likes__message">Ninguém curtiu esta postagem ainda.</p>;
  }

  return (
    <>
      {followError && (
        <p className="likes__error" role="alert">
          {followError}
        </p>
      )}
      <ul className="likes">
        {users.map((user) => {
          const name = `${user.nome} ${user.sobrenome}`;
          const following = follow.isFollowing(user.id, user.seguindo);
          return (
            <li key={user.id} className="likes__item">
              <ProfileLink user={user} decorative className="profile-link--avatar likes__photo" onNavigate={onClose}>
                <Avatar user={user} size={44} />
              </ProfileLink>
              <span className="likes__who">
                <ProfileLink user={user} className="likes__name" onNavigate={onClose}>
                  {name}
                </ProfileLink>
                <ProfileLink user={user} decorative className="likes__username" onNavigate={onClose}>
                  @{user.username}
                </ProfileLink>
              </span>
              {!user.eu && !user.desativada && (
                <button
                  type="button"
                  className={`likes__follow${following ? ' is-following' : ''}`}
                  aria-pressed={following}
                  aria-label={`${following ? 'Deixar de seguir' : 'Seguir'} ${name}`}
                  disabled={follow.isBusy(user.id)}
                  onClick={() => toggleFollow(user)}
                >
                  {following ? 'Seguindo' : 'Seguir'}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {error && (
        <p className="likes__error" role="alert">
          {error}
        </p>
      )}
      {page < totalPages && (
        <div className="likes__footer">
          <button type="button" className="likes__more" onClick={() => load(page + 1)} disabled={loadingMore}>
            {loadingMore ? 'Carregando...' : 'Carregar mais'}
          </button>
        </div>
      )}
    </>
  );
}
