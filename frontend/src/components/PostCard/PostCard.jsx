import { Ban, Bookmark, Check, Heart, MessageCircle, Share, Trash2, UserCheck, UserPlus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { postPath } from '../../config/routes.js';
import { useFollow } from '../../contexts/FollowContext.jsx';
import { deletePost, likePost, parsePostError, savePost, unlikePost, unsavePost } from '../../services/postService.js';
import { imageUrl } from '../../utils/imageUrl.js';
import { formatDateTime, formatFullDate, postTime } from '../../utils/postTime.js';
import Avatar from '../Avatar/Avatar.jsx';
import ImageViewer from '../ImageViewer/ImageViewer.jsx';
import LikesModal from '../LikesModal/LikesModal.jsx';
import OptionsMenu from '../OptionsMenu/OptionsMenu.jsx';
import ProfileLink from '../ProfileLink/ProfileLink.jsx';
import ConfirmDialog from '../PostDialogs/ConfirmDialog.jsx';
import SuspendPostDialog from '../PostDialogs/SuspendPostDialog.jsx';
import './PostCard.css';

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Copia o link para a área de transferência (com reserva para navegadores sem a API moderna).
async function copyToClipboard(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.position = 'fixed';
  field.style.opacity = '0';
  document.body.appendChild(field);
  field.select();
  const ok = document.execCommand('copy');
  document.body.removeChild(field);
  if (!ok) throw new Error('copy failed');
}

/**
 * Uma postagem no feed.
 *
 * - post: objeto devolvido pelo servidor (veja services/postService.js).
 * - now: hora atual em ms (o feed atualiza a cada 30 s, para "32s" virar "1 min").
 *
 * Tempo: relativo ao lado do nome ("32s", "10h", "1d", "1 sem"); depois de uma semana vira a
 * data completa, abaixo do último elemento da postagem (texto ou imagem).
 * Curtir e salvar são otimistas (mudam na hora e voltam atrás se o servidor recusar).
 * Clicar na postagem abre a página dela; os botões e links dentro do cartão não disparam isso.
 *
 * Modo `detail` (página da postagem): o cartão não é clicável, mostra data e hora completas
 * abaixo do conteúdo, o ícone de comentário chama `onComment` e o número de curtidas vira um
 * botão que chama `onOpenLikes` (lista de quem curtiu). `commentCount` (se informado) substitui
 * o total de comentários da postagem, para a página manter o número em dia.
 *
 * Menu "⋯" (canto do cabeçalho): Seguir/Seguindo o autor (quem não é o autor), Ver curtidas, Ver
 * comentários, Compartilhar, Salvar, e conforme a permissão que o servidor informou: Excluir
 * (`podeExcluir`, só o autor) e Suspender (`podeSuspender`, só administrador). Quem decide de
 * verdade é o servidor; as flags só montam o menu.
 * - onDeleted(post) / onSuspended(post): a lista tira a postagem; a página decide o que fazer.
 * - onViewComments: (página da postagem) leva até os comentários.
 */
export default function PostCard({
  post,
  now,
  detail = false,
  commentCount,
  onComment,
  onOpenLikes,
  onViewComments,
  onDeleted,
  onSuspended,
  onUnsaved,
}) {
  const navigate = useNavigate();
  const { autor } = post;
  const fullName = `${autor.nome} ${autor.sobrenome}`;
  const href = postPath(post.id);

  const [liked, setLiked] = useState(post.curtiu);
  const [likes, setLikes] = useState(post.totalCurtidas);
  const [saved, setSaved] = useState(post.salvou);
  const [busy, setBusy] = useState({ like: false, save: false });
  const [shared, setShared] = useState(false);
  const [error, setError] = useState('');
  const [imageFailed, setImageFailed] = useState(false);
  const [viewingImage, setViewingImage] = useState(false);
  const [dialog, setDialog] = useState(null); // 'likes' | 'delete' | 'suspend'
  const sharedTimer = useRef(null);
  const follow = useFollow();
  const following = follow.isFollowing(autor.id, post.seguindoAutor);

  useEffect(() => () => clearTimeout(sharedTimer.current), []);

  const time = postTime(post.criadaEm, now);
  const src = imageUrl(post.imagem);
  const comments = commentCount ?? post.totalComentarios;

  function setBusyFlag(name, value) {
    setBusy((current) => ({ ...current, [name]: value }));
  }

  async function toggleLike() {
    if (busy.like) return;
    const wasLiked = liked;
    const wasCount = likes;
    setError('');
    setBusyFlag('like', true);
    setLiked(!wasLiked); // otimista
    setLikes(wasCount + (wasLiked ? -1 : 1));
    try {
      const result = await (wasLiked ? unlikePost(post.id) : likePost(post.id));
      setLiked(result.curtiu);
      setLikes(result.totalCurtidas); // número oficial do servidor
    } catch (err) {
      setLiked(wasLiked);
      setLikes(wasCount);
      setError(parsePostError(err).message);
    } finally {
      setBusyFlag('like', false);
    }
  }

  async function toggleSave() {
    if (busy.save) return;
    const wasSaved = saved;
    setError('');
    setBusyFlag('save', true);
    setSaved(!wasSaved);
    try {
      const result = await (wasSaved ? unsavePost(post.id) : savePost(post.id));
      setSaved(result.salvou);
      if (!result.salvou) onUnsaved?.(post); // na página Salvos, o cartão sai da lista
    } catch (err) {
      setSaved(wasSaved);
      setError(parsePostError(err).message);
    } finally {
      setBusyFlag('save', false);
    }
  }

  async function share() {
    setError('');
    try {
      await copyToClipboard(new URL(href, window.location.origin).href);
      setShared(true);
      clearTimeout(sharedTimer.current);
      sharedTimer.current = setTimeout(() => setShared(false), 2000);
    } catch {
      setError('Não foi possível copiar o link. Copie o endereço da barra do navegador.');
    }
  }

  async function toggleFollow() {
    setError('');
    const result = await follow.toggle(autor.id, following);
    if (!result.ok && !result.skipped) setError(result.message);
  }

  async function confirmDelete() {
    try {
      await deletePost(post.id);
    } catch (err) {
      if (parsePostError(err).code !== 'POST_NOT_FOUND') throw err; // 404: já não existe, some da tela do mesmo jeito
    }
    setDialog(null);
    onDeleted?.(post);
  }

  const menuItems = [];
  if (!post.ehAutor) {
    menuItems.push({
      id: 'follow',
      label: `${following ? 'Seguindo' : 'Seguir'} @${autor.username}`,
      icon: following ? UserCheck : UserPlus,
      checked: following,
      onSelect: toggleFollow,
    });
  }
  menuItems.push(
    { id: 'likes', label: 'Ver curtidas', icon: Heart, onSelect: () => (onOpenLikes ? onOpenLikes() : setDialog('likes')) },
    { id: 'comments', label: 'Ver comentários', icon: MessageCircle, onSelect: () => (onViewComments ? onViewComments() : navigate(href)) },
    { id: 'share', label: 'Compartilhar', icon: Share, onSelect: share },
    { id: 'save', label: saved ? 'Remover dos salvos' : 'Salvar', icon: Bookmark, onSelect: toggleSave },
  );
  if (post.podeExcluir) menuItems.push({ id: 'delete', label: 'Excluir', icon: Trash2, danger: true, onSelect: () => setDialog('delete') });
  if (post.podeSuspender) menuItems.push({ id: 'suspend', label: 'Suspender', icon: Ban, danger: true, onSelect: () => setDialog('suspend') });

  // Clique em qualquer parte "vazia" do cartão abre a postagem. Ignora botões, links,
  // o caso de a pessoa estar selecionando texto para copiar e cliques vindos das janelas
  // (que ficam fora do cartão na tela, mas "dentro" dele para o React).
  function handleCardClick(event) {
    if (!event.currentTarget.contains(event.target)) return;
    if (event.target.closest('a, button')) return;
    if (window.getSelection?.()?.toString()) return;
    navigate(href);
  }

  return (
    <article
      className={`post${detail ? ' post--detail' : ''}`}
      aria-label={`Postagem de ${fullName}`}
      onClick={detail ? undefined : handleCardClick}
    >
      <ProfileLink user={autor} decorative className="profile-link--avatar">
        <Avatar user={autor} size={44} />
      </ProfileLink>

      <div className="post__main">
        <div className="post__top">
          <p className="post__header">
            <ProfileLink user={autor} className="post__name">
              {fullName}
            </ProfileLink>
            <ProfileLink user={autor} decorative className="post__username">
              @{autor.username}
            </ProfileLink>
            {!detail && !time.isDate && (
              <>
                <span className="post__dot" aria-hidden="true">
                  ·
                </span>
                <Link to={href} className="post__time" title={formatDateTime(post.criadaEm)}>
                  <time dateTime={post.criadaEm}>{time.label}</time>
                </Link>
              </>
            )}
          </p>
          <OptionsMenu label="Mais opções da postagem" items={menuItems} />
        </div>

        {post.titulo && <h3 className="post__title">{post.titulo}</h3>}
        {post.conteudo && <p className="post__text">{post.conteudo}</p>}

        {src && (
          <div className="post__media">
            {imageFailed ? (
              <p className="post__media-fallback">Não foi possível carregar a imagem.</p>
            ) : (
              <button
                type="button"
                className="post__media-button"
                aria-label={`Ampliar imagem da postagem de ${fullName}`}
                aria-haspopup="dialog"
                onClick={() => setViewingImage(true)}
              >
                <img
                  src={src}
                  alt={`Imagem da postagem de ${fullName}`}
                  loading="lazy"
                  onError={() => setImageFailed(true)}
                />
              </button>
            )}
          </div>
        )}

        {detail && (
          <p className="post__date post__date--detail">
            <time dateTime={post.criadaEm}>{formatDateTime(post.criadaEm)}</time>
          </p>
        )}
        {!detail && time.isDate && (
          <Link to={href} className="post__date" title={formatDateTime(post.criadaEm)}>
            <time dateTime={post.criadaEm}>{formatFullDate(post.criadaEm)}</time>
          </Link>
        )}

        <div className="post__actions" role="group" aria-label="Ações da postagem">
          {detail ? (
            <button
              type="button"
              className="post__action post__action--comment"
              aria-label={`Comentar. ${plural(comments, 'comentário', 'comentários')}`}
              onClick={onComment}
            >
              <MessageCircle aria-hidden="true" focusable="false" size={20} />
              <span aria-hidden="true">{comments}</span>
            </button>
          ) : (
            <Link
              to={href}
              className="post__action post__action--comment"
              aria-label={`Comentar. ${plural(comments, 'comentário', 'comentários')}`}
            >
              <MessageCircle aria-hidden="true" focusable="false" size={20} />
              <span aria-hidden="true">{comments}</span>
            </Link>
          )}

          {detail && onOpenLikes ? (
            // Dois botões: o coração curte; o número abre a lista de quem curtiu.
            <span className={`post__like-group${liked ? ' is-active' : ''}`}>
              <button
                type="button"
                className={`post__action post__action--like${liked ? ' is-active' : ''}`}
                aria-pressed={liked}
                aria-label="Curtir"
                onClick={toggleLike}
                disabled={busy.like}
              >
                <Heart aria-hidden="true" focusable="false" size={20} fill={liked ? 'currentColor' : 'none'} />
              </button>
              {likes > 0 ? (
                <button
                  type="button"
                  className="post__count"
                  aria-label={`Ver quem curtiu. ${plural(likes, 'curtida', 'curtidas')}`}
                  onClick={onOpenLikes}
                >
                  {likes}
                </button>
              ) : (
                <span className="post__count post__count--zero" aria-hidden="true">
                  0
                </span>
              )}
            </span>
          ) : (
            <button
              type="button"
              className={`post__action post__action--like${liked ? ' is-active' : ''}`}
              aria-pressed={liked}
              aria-label={`Curtir. ${plural(likes, 'curtida', 'curtidas')}`}
              onClick={toggleLike}
              disabled={busy.like}
            >
              <Heart aria-hidden="true" focusable="false" size={20} fill={liked ? 'currentColor' : 'none'} />
              <span aria-hidden="true">{likes}</span>
            </button>
          )}

          <button
            type="button"
            className={`post__action post__action--save${saved ? ' is-active' : ''}`}
            aria-pressed={saved}
            aria-label={saved ? 'Remover dos salvos' : 'Salvar'}
            onClick={toggleSave}
            disabled={busy.save}
          >
            <Bookmark aria-hidden="true" focusable="false" size={20} fill={saved ? 'currentColor' : 'none'} />
          </button>

          <button
            type="button"
            className={`post__action post__action--share${shared ? ' is-active' : ''}`}
            aria-label="Compartilhar (copiar link)"
            onClick={share}
          >
            {shared ? (
              <Check aria-hidden="true" focusable="false" size={20} />
            ) : (
              <Share aria-hidden="true" focusable="false" size={20} />
            )}
          </button>
        </div>

        <p className="sr-only" role="status">
          {shared ? 'Link da postagem copiado.' : ''}
        </p>
        {error && (
          <p className="post__error" role="alert">
            {error}
          </p>
        )}
      </div>

      {viewingImage && (
        <ImageViewer src={src} alt={`Imagem da postagem de ${fullName}`} onClose={() => setViewingImage(false)} />
      )}

      {dialog === 'likes' && <LikesModal open postId={post.id} onClose={() => setDialog(null)} />}

      {dialog === 'delete' && (
        <ConfirmDialog
          title="Excluir postagem?"
          confirmLabel="Excluir"
          onConfirm={confirmDelete}
          onClose={() => setDialog(null)}
        >
          Esta postagem será excluída para sempre, junto com as curtidas e os comentários. Essa ação não pode ser
          desfeita.
        </ConfirmDialog>
      )}

      {dialog === 'suspend' && (
        <SuspendPostDialog
          post={post}
          onClose={() => setDialog(null)}
          onDone={() => {
            setDialog(null);
            onSuspended?.(post);
          }}
          onGone={() => {
            setDialog(null);
            onDeleted?.(post);
          }}
        />
      )}
    </article>
  );
}
