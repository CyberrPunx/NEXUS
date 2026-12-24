import { Check, Share, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { noticePath } from '../../config/routes.js';
import { deleteNotice, parseNoticeError } from '../../services/noticeService.js';
import { imageUrl } from '../../utils/imageUrl.js';
import { formatDateTime, formatFullDate, postTime } from '../../utils/postTime.js';
import Avatar from '../Avatar/Avatar.jsx';
import ImageViewer from '../ImageViewer/ImageViewer.jsx';
import OptionsMenu from '../OptionsMenu/OptionsMenu.jsx';
import ProfileLink from '../ProfileLink/ProfileLink.jsx';
import ConfirmDialog from '../PostDialogs/ConfirmDialog.jsx';
import '../PostCard/PostCard.css';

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
 * Um aviso no mural. Mesmo visual do cartão de postagem (usa as mesmas classes), mas sem curtir,
 * comentar nem salvar: só COMPARTILHAR (copia o link do aviso).
 *
 * Menu "⋯": Compartilhar e, só para o administrador que publicou (`podeExcluir`, informado pelo
 * servidor), Excluir. Quem decide de verdade é o servidor; a flag só monta o menu.
 * Clicar no aviso abre a página dele; os botões e links dentro do cartão não disparam isso.
 *
 * Modo `detail` (página do aviso): o cartão não é clicável e mostra data e hora completas.
 * - onDeleted(aviso): a lista tira o aviso; a página decide o que fazer.
 */
export default function NoticeCard({ notice, now, detail = false, onDeleted }) {
  const navigate = useNavigate();
  const { autor } = notice;
  const fullName = `${autor.nome} ${autor.sobrenome}`;
  const href = noticePath(notice.id);

  const [shared, setShared] = useState(false);
  const [error, setError] = useState('');
  const [imageFailed, setImageFailed] = useState(false);
  const [viewingImage, setViewingImage] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const sharedTimer = useRef(null);

  useEffect(() => () => clearTimeout(sharedTimer.current), []);

  const time = postTime(notice.criadoEm, now);
  const src = imageUrl(notice.imagem);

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

  async function confirmDelete() {
    try {
      await deleteNotice(notice.id);
    } catch (err) {
      if (parseNoticeError(err).code !== 'NOTICE_NOT_FOUND') throw err; // 404: já não existe, some da tela do mesmo jeito
    }
    setConfirmingDelete(false);
    onDeleted?.(notice);
  }

  const menuItems = [{ id: 'share', label: 'Compartilhar', icon: Share, onSelect: share }];
  if (notice.podeExcluir) {
    menuItems.push({ id: 'delete', label: 'Excluir', icon: Trash2, danger: true, onSelect: () => setConfirmingDelete(true) });
  }

  // Clique em qualquer parte "vazia" do cartão abre o aviso. Ignora botões, links, texto selecionado
  // e cliques vindos das janelas (que ficam fora do cartão na tela, mas "dentro" dele para o React).
  function handleCardClick(event) {
    if (!event.currentTarget.contains(event.target)) return;
    if (event.target.closest('a, button')) return;
    if (window.getSelection?.()?.toString()) return;
    navigate(href);
  }

  return (
    <article
      className={`post post--notice${detail ? ' post--detail' : ''}`}
      aria-label={`Aviso de ${fullName}`}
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
                <Link to={href} className="post__time" title={formatDateTime(notice.criadoEm)}>
                  <time dateTime={notice.criadoEm}>{time.label}</time>
                </Link>
              </>
            )}
          </p>
          <OptionsMenu label="Mais opções do aviso" items={menuItems} />
        </div>

        {notice.titulo && <h3 className="post__title">{notice.titulo}</h3>}
        {notice.conteudo && <p className="post__text">{notice.conteudo}</p>}

        {src && (
          <div className="post__media">
            {imageFailed ? (
              <p className="post__media-fallback">Não foi possível carregar a imagem.</p>
            ) : (
              <button
                type="button"
                className="post__media-button"
                aria-label={`Ampliar imagem do aviso de ${fullName}`}
                aria-haspopup="dialog"
                onClick={() => setViewingImage(true)}
              >
                <img src={src} alt={`Imagem do aviso de ${fullName}`} loading="lazy" onError={() => setImageFailed(true)} />
              </button>
            )}
          </div>
        )}

        {detail && (
          <p className="post__date post__date--detail">
            <time dateTime={notice.criadoEm}>{formatDateTime(notice.criadoEm)}</time>
          </p>
        )}
        {!detail && time.isDate && (
          <Link to={href} className="post__date" title={formatDateTime(notice.criadoEm)}>
            <time dateTime={notice.criadoEm}>{formatFullDate(notice.criadoEm)}</time>
          </Link>
        )}

        <div className="post__actions" role="group" aria-label="Ações do aviso">
          <button
            type="button"
            className={`post__action post__action--share${shared ? ' is-active' : ''}`}
            aria-label="Compartilhar (copiar link)"
            onClick={share}
          >
            {shared ? <Check aria-hidden="true" focusable="false" size={20} /> : <Share aria-hidden="true" focusable="false" size={20} />}
          </button>
        </div>

        <p className="sr-only" role="status">
          {shared ? 'Link do aviso copiado.' : ''}
        </p>
        {error && (
          <p className="post__error" role="alert">
            {error}
          </p>
        )}
      </div>

      {viewingImage && (
        <ImageViewer src={src} alt={`Imagem do aviso de ${fullName}`} onClose={() => setViewingImage(false)} />
      )}

      {confirmingDelete && (
        <ConfirmDialog title="Excluir aviso?" confirmLabel="Excluir" onConfirm={confirmDelete} onClose={() => setConfirmingDelete(false)}>
          Este aviso será excluído para sempre, para todas as pessoas. Essa ação não pode ser desfeita.
        </ConfirmDialog>
      )}
    </article>
  );
}
