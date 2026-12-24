import { Trash2, UserCheck, UserPlus, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { profilePath } from '../../config/routes.js';
import { useFollow } from '../../contexts/FollowContext.jsx';
import { formatDateTime, postTime } from '../../utils/postTime.js';
import Avatar from '../Avatar/Avatar.jsx';
import OptionsMenu from '../OptionsMenu/OptionsMenu.jsx';
import ProfileLink from '../ProfileLink/ProfileLink.jsx';
import ConfirmDialog from '../PostDialogs/ConfirmDialog.jsx';
import './CommentList.css';

/**
 * Lista de comentários (já na ordem certa: mais recentes primeiro).
 * - now: hora atual em ms (para "32s" virar "1 min").
 * - onDelete(comentario): promessa que exclui (só o autor); erros aparecem na janela de confirmação.
 */
export default function CommentList({ comments, now, onDelete }) {
  return (
    <ul className="comment-list">
      {comments.map((comment) => (
        <CommentItem key={comment.id} comment={comment} now={now} onDelete={onDelete} />
      ))}
    </ul>
  );
}

/**
 * Um comentário, com o menu "⋯": Seguir/Seguindo o autor (não aparece nos meus), Ver perfil
 * e Excluir (só nos meus, conforme `podeExcluir` do servidor, que confere de novo ao excluir).
 * A foto, o nome e o @usuário do autor levam ao perfil dele.
 */
function CommentItem({ comment, now, onDelete }) {
  const navigate = useNavigate();
  const follow = useFollow();
  const { autor } = comment;
  const name = `${autor.nome} ${autor.sobrenome}`;
  const time = postTime(comment.criadoEm, now);
  const following = follow.isFollowing(autor.id, comment.seguindoAutor);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState('');

  async function toggleFollow() {
    setError('');
    const result = await follow.toggle(autor.id, following);
    if (!result.ok && !result.skipped) setError(result.message);
  }

  const items = [];
  if (!comment.ehAutor && !autor.desativada) {
    items.push({
      id: 'follow',
      label: `${following ? 'Seguindo' : 'Seguir'} @${autor.username}`,
      icon: following ? UserCheck : UserPlus,
      checked: following,
      onSelect: toggleFollow,
    });
  }
  // Conta desativada: não existe perfil para abrir nem pessoa para seguir.
  if (!autor.desativada) {
    items.push({ id: 'profile', label: 'Ver perfil', icon: UserRound, onSelect: () => navigate(profilePath(autor.username)) });
  }
  if (comment.podeExcluir) items.push({ id: 'delete', label: 'Excluir', icon: Trash2, danger: true, onSelect: () => setConfirming(true) });

  return (
    <li className="comment">
      <ProfileLink user={autor} decorative className="profile-link--avatar">
        <Avatar user={autor} size={40} />
      </ProfileLink>
      <div className="comment__main">
        <div className="comment__top">
          <p className="comment__header">
            <ProfileLink user={autor} className="comment__name">
              {name}
            </ProfileLink>
            <ProfileLink user={autor} decorative className="comment__username">
              @{autor.username}
            </ProfileLink>
            <span className="comment__dot" aria-hidden="true">
              ·
            </span>
            <time className="comment__time" dateTime={comment.criadoEm} title={formatDateTime(comment.criadoEm)}>
              {time.label}
            </time>
          </p>
          {items.length > 0 && <OptionsMenu label={`Mais opções do comentário de ${name}`} items={items} />}
        </div>
        <p className="comment__text">{comment.comentario}</p>
        {error && (
          <p className="comment__error" role="alert">
            {error}
          </p>
        )}
      </div>

      {confirming && (
        <ConfirmDialog
          title="Excluir comentário?"
          confirmLabel="Excluir"
          onConfirm={async () => {
            await onDelete(comment); // se der certo, o item sai da lista (e a janela junto)
          }}
          onClose={() => setConfirming(false)}
        >
          Este comentário será excluído para sempre. Essa ação não pode ser desfeita.
        </ConfirmDialog>
      )}
    </li>
  );
}
