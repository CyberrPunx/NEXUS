import { Link } from 'react-router-dom';
import { FileText, Heart, Megaphone, MessageCircle, UserPlus, X } from 'lucide-react';
import { noticePath, postPath, profilePath } from '../../config/routes.js';
import { useFollow } from '../../contexts/FollowContext.jsx';
import { postTime, formatDateTime } from '../../utils/postTime.js';
import Avatar from '../Avatar/Avatar.jsx';
import './NotificationItem.css';

// Cada tipo: ícone, cor do círculo, o que a pessoa fez e para onde o clique leva.
const TYPES = {
  CURTIDA_POST: { Icon: Heart, tone: 'like', action: 'curtiu sua postagem' },
  COMENTARIO_POST: { Icon: MessageCircle, tone: 'comment', action: 'comentou na sua postagem' },
  POST_USUARIO_SEGUIDO: { Icon: FileText, tone: 'post', action: 'publicou uma nova postagem' },
  NOVO_SEGUIDOR: { Icon: UserPlus, tone: 'follow', action: 'começou a seguir você' },
  AVISO_POST: { Icon: Megaphone, tone: 'notice', action: 'publicou um novo aviso' },
};

function destinationOf(item) {
  if (item.tipo === 'NOVO_SEGUIDOR') return profilePath(item.ator.username);
  if (item.tipo === 'AVISO_POST') return noticePath(item.avisoId);
  return postPath(item.postagemId);
}

/**
 * Uma notificação: [ícone do tipo] [foto] nome + o que fez + título/trecho, e o tempo embaixo.
 * A linha toda é um link para o destino; o X (excluir) e o Seguir/Seguindo ficam FORA do link
 * (botão dentro de link não é permitido e atrapalharia leitores de tela).
 * O texto ocupa no máximo 2 linhas e termina em reticências.
 */
export default function NotificationItem({ item, now, onRemove, onToggleFollow }) {
  const { isFollowing, isBusy } = useFollow();
  const type = TYPES[item.tipo];
  if (!type) return null;

  const { Icon } = type;
  const fullName = `${item.ator.nome} ${item.ator.sobrenome}`;
  const { label } = postTime(item.criadaEm, now);
  const sentence = item.contexto ? `${type.action}: ${item.contexto}` : type.action;
  const isFollower = item.tipo === 'NOVO_SEGUIDOR';
  const following = isFollower && isFollowing(item.ator.id, item.euSigo);

  return (
    <li className="notif">
      <Link to={destinationOf(item)} className="notif__link">
        <span className={`notif__icon notif__icon--${type.tone}`} aria-hidden="true">
          <Icon size={16} />
        </span>
        <Avatar user={item.ator} size={44} />
        <span className="notif__body">
          <span className="notif__text" title={`${fullName} ${sentence}`}>
            <strong className="notif__name">{fullName}</strong> {sentence}
          </span>
          <time className="notif__time" dateTime={item.criadaEm} title={formatDateTime(item.criadaEm)}>
            {label}
          </time>
        </span>
      </Link>

      {isFollower && (
        <button
          type="button"
          className={`notif__follow${following ? ' notif__follow--following' : ''}`}
          aria-label={following ? `Deixar de seguir ${fullName}` : `Seguir ${fullName}`}
          disabled={isBusy(item.ator.id)}
          onClick={() => onToggleFollow(item.ator.id, following)}
        >
          {following ? 'Seguindo' : 'Seguir'}
        </button>
      )}

      <button type="button" className="notif__remove" aria-label={`Excluir notificação de ${fullName}`} onClick={() => onRemove(item.id)}>
        <X size={18} aria-hidden="true" />
      </button>
    </li>
  );
}
