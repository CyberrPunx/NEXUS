import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Avatar from '../../components/Avatar/Avatar.jsx';
import ProfileLink from '../../components/ProfileLink/ProfileLink.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import ImageViewer from '../../components/ImageViewer/ImageViewer.jsx';
import ReactivatePostDialog from '../../components/PostDialogs/ReactivatePostDialog.jsx';
import { postPath } from '../../config/routes.js';
import { listSuspendedPosts, parsePostError } from '../../services/postService.js';
import { formatDateTime } from '../../utils/formatDate.js';
import { imageUrl } from '../../utils/imageUrl.js';
import SettingsPage from './SettingsPage.jsx';
import './AdminPosts.css';

const EXCERPT_MAX = 240;

const fullName = (person) => `${person.nome} ${person.sobrenome}`;

// Trecho do texto (a postagem completa abre pelo link). Imagem sem texto vira "(só imagem)".
function excerpt(post) {
  const text = (post.conteudo ?? '').replace(/\s+/g, ' ').trim();
  if (!text) return post.imagem ? '(Postagem só com imagem)' : '(Sem texto)';
  return text.length > EXCERPT_MAX ? `${text.slice(0, EXCERPT_MAX).trimEnd()}…` : text;
}

/**
 * Administração > Postagens suspensas (só administradores; o servidor também confere).
 * Mostra as postagens suspensas, quem suspendeu e por quê, e permite reativar (com justificativa).
 */
export default function AdminPosts() {
  const [pagina, setPagina] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [data, setData] = useState(null); // última resposta boa (continua na tela durante o recarregamento)
  const [target, setTarget] = useState(null); // postagem a reativar
  const [viewing, setViewing] = useState(null); // imagem ampliada: { src, alt }
  const [banner, setBanner] = useState(null); // { type: 'success' | 'error', message }
  const bannerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    listSuspendedPosts({ pagina })
      .then((result) => {
        if (cancelled) return;
        // Página além do fim (a última postagem da página foi reativada): volta para a última.
        if (result.postagens.length === 0 && result.pagina > result.totalPaginas) {
          setPagina(result.totalPaginas);
          return;
        }
        setData(result);
        setLoadError('');
        setLoading(false);
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(parsePostError(error).message);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pagina, reloadKey]);

  // Depois de uma ação, o aviso recebe o foco (o botão que abriu o diálogo pode ter saído da lista).
  useEffect(() => {
    if (banner) bannerRef.current?.focus();
  }, [banner]);

  const reload = () => setReloadKey((key) => key + 1);

  function handleDone() {
    setTarget(null);
    setBanner({ type: 'success', message: 'A postagem foi reativada e já aparece no feed.' });
    reload();
  }

  function handleGone() {
    setTarget(null);
    setBanner({ type: 'error', message: 'Esta postagem não existe mais (o autor a excluiu).' });
    reload();
  }

  const posts = data?.postagens ?? [];

  return (
    <SettingsPage title="Postagens suspensas">
      <p className="adminposts__intro">
        Revise as postagens suspensas e, quando necessário, reative-as. Toda reativação exige uma justificativa, que
        fica registrada no histórico de moderação. Para suspender uma postagem, use o menu (⋯) da própria postagem.
      </p>

      {banner && (
        <div
          ref={bannerRef}
          tabIndex={-1}
          className={`settings-notice settings-notice--${banner.type} adminposts__banner`}
          role={banner.type === 'error' ? 'alert' : 'status'}
        >
          {banner.message}
        </div>
      )}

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
        <p className="adminposts__status" role="status">
          Carregando…
        </p>
      )}

      {data && (
        <section
          aria-label="Postagens suspensas"
          aria-busy={loading}
          className={loading ? 'adminposts__results adminposts__results--loading' : 'adminposts__results'}
        >
          <p className="adminposts__count" role="status">
            {data.total === 1 ? '1 postagem suspensa' : `${data.total} postagens suspensas`}
          </p>

          {posts.length === 0 ? (
            <EmptyState title="Nenhuma postagem suspensa">Quando uma postagem for suspensa, ela aparece aqui.</EmptyState>
          ) : (
            <ul className="adminposts__list">
              {posts.map((post) => (
                <li key={post.id} className="adminposts__item">
                  <div className="adminposts__row">
                    {post.autor ? (
                      <ProfileLink user={post.autor} decorative className="profile-link--avatar">
                        <Avatar user={post.autor} size={44} />
                      </ProfileLink>
                    ) : (
                      <Avatar user={post.autor} size={44} />
                    )}
                    <div className="adminposts__info">
                      <p className="adminposts__name">
                        {post.autor ? <ProfileLink user={post.autor}>{fullName(post.autor)}</ProfileLink> : 'Autor removido'}
                      </p>
                      <p className="adminposts__meta">
                        {post.autor ? `@${post.autor.username} · ` : ''}
                        publicada em {formatDateTime(post.criadaEm)}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="settings-btn settings-btn--primary"
                      onClick={() => setTarget(post)}
                      aria-label={`Reativar a postagem ${post.id}${post.autor ? ` de ${fullName(post.autor)}` : ''}`}
                    >
                      Reativar
                    </button>
                  </div>

                  <div className="adminposts__content">
                    {post.titulo && <p className="adminposts__title">{post.titulo}</p>}
                    <p className="adminposts__text">{excerpt(post)}</p>
                    {post.imagem && (
                      <img
                        className="adminposts__thumb image-viewer-trigger"
                        src={imageUrl(post.imagem)}
                        alt="Imagem da postagem"
                        loading="lazy"
                        role="button"
                        tabIndex={0}
                        aria-label="Ampliar imagem da postagem"
                        aria-haspopup="dialog"
                        onClick={() => setViewing({ src: imageUrl(post.imagem), alt: 'Imagem da postagem' })}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            setViewing({ src: imageUrl(post.imagem), alt: 'Imagem da postagem' });
                          }
                        }}
                      />
                    )}
                    <Link className="adminposts__open" to={postPath(post.id)}>
                      Abrir postagem completa
                    </Link>
                  </div>

                  {post.suspensao && (
                    <div className="adminposts__suspension">
                      <p className="adminposts__suspension-meta">
                        Suspensa em {formatDateTime(post.suspensao.data)}
                        {post.suspensao.por
                          ? ` por ${fullName(post.suspensao.por)} (@${post.suspensao.por.username})`
                          : ''}
                        .
                      </p>
                      <p className="adminposts__reason">{post.suspensao.justificativa}</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          {data.totalPaginas > 1 && (
            <nav className="adminposts__pager" aria-label="Páginas de postagens suspensas">
              <button
                type="button"
                className="settings-btn settings-btn--secondary"
                onClick={() => setPagina(data.pagina - 1)}
                disabled={data.pagina <= 1 || loading}
              >
                Anterior
              </button>
              <span className="adminposts__pager-text">
                Página {data.pagina} de {data.totalPaginas}
              </span>
              <button
                type="button"
                className="settings-btn settings-btn--secondary"
                onClick={() => setPagina(data.pagina + 1)}
                disabled={data.pagina >= data.totalPaginas || loading}
              >
                Próxima
              </button>
            </nav>
          )}
        </section>
      )}

      {viewing && <ImageViewer src={viewing.src} alt={viewing.alt} onClose={() => setViewing(null)} />}

      {target && (
        <ReactivatePostDialog
          key={target.id}
          post={target}
          onClose={() => setTarget(null)}
          onDone={handleDone}
          onGone={handleGone}
        />
      )}
    </SettingsPage>
  );
}
