import { Settings } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import Avatar from '../../components/Avatar/Avatar.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import PostFeed from '../../components/PostFeed/PostFeed.jsx';
import { ROUTES } from '../../config/routes.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useComposer } from '../../contexts/ComposerContext.jsx';
import { useFollow } from '../../contexts/FollowContext.jsx';
import { getProfile, parseProfileError } from '../../services/profileService.js';
import ContactSection from './ContactSection.jsx';
import EditProfileModal from './EditProfileModal.jsx';
import FollowListModal from './FollowListModal.jsx';
import { ProfileSection, ClampedText } from './ProfileSection.jsx';
import './Profile.css';

/**
 * Perfil. Duas rotas usam esta página:
 *  - /perfil           o MEU perfil (botão "Editar perfil" e canetas de edição)
 *  - /perfil/:username o perfil de outra pessoa (botão Seguir / Seguindo)
 * Abrir /perfil/<meu @usuário> leva para /perfil (um só endereço para o meu perfil, e o menu fica selecionado).
 */
export default function Profile() {
  const { username: param } = useParams();
  const { user } = useAuth();
  if (param && param.toLowerCase() === user.username) return <Navigate to={ROUTES.profile} replace />;
  const username = param ?? user.username;
  // key: ao trocar de perfil (ex.: clicar em um seguidor) o estado recomeça do zero.
  return <ProfileView key={username} username={username} isOwnRoute={!param} />;
}

function ProfileView({ username, isOwnRoute }) {
  const { refreshSession } = useAuth();
  const { lastPublished } = useComposer();
  const follow = useFollow();

  const [state, setState] = useState({ status: 'loading', profile: null, error: '' }); // loading | ready | notfound | error
  const [list, setList] = useState(null); // 'seguidores' | 'seguindo' | null (janela aberta)
  const [editing, setEditing] = useState(null); // 'all' | 'sobre' | 'formacao' | 'contato' | null
  const [followError, setFollowError] = useState('');

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setState({ status: 'loading', profile: null, error: '' });
      try {
        const { perfil } = await getProfile(username);
        setState({ status: 'ready', profile: perfil, error: '' });
      } catch (err) {
        const { message, status } = parseProfileError(err);
        if (silent) return; // atualização silenciosa que falhou: mantém o que já está na tela
        setState({ status: status === 404 ? 'notfound' : 'error', profile: null, error: message });
      }
    },
    [username],
  );

  useEffect(() => {
    load(false);
  }, [load]);

  if (state.status === 'loading') {
    return (
      <p className="profile__status" role="status">
        Carregando perfil...
      </p>
    );
  }
  if (state.status === 'notfound') {
    return (
      <EmptyState title="Perfil não encontrado">Este perfil não existe ou não está disponível.</EmptyState>
    );
  }
  if (state.status === 'error') {
    return (
      <div className="profile__status">
        <p role="alert">{state.error}</p>
        <button type="button" className="profile__link-button" onClick={() => load(false)}>
          Tentar novamente
        </button>
      </div>
    );
  }

  const p = state.profile;
  const isOwn = p.ehEu;
  const fullName = `${p.nome} ${p.sobrenome}`;
  const following = follow.isFollowing(p.id, p.euSigo);
  // O servidor contou os seguidores quando a página abriu; seguir/deixar de seguir depois disso ajusta o número na hora.
  const followers = Math.max(0, p.totais.seguidores + (following === p.euSigo ? 0 : following ? 1 : -1));
  const contact = p.contato;
  const hasContact = Boolean(contact.email || contact.telefone || contact.links.length > 0);

  async function toggleFollow() {
    const result = await follow.toggle(p.id, following);
    setFollowError(result.ok || result.skipped ? '' : result.message);
  }

  async function handleSaved() {
    await load(true);
    refreshSession().catch(() => {}); // a foto e o nome do menu acompanham
  }

  return (
    <>
      {isOwn && (
        <div className="profile-bar">
          <Link to={ROUTES.settings} className="profile-bar__settings" aria-label="Configurações">
            <Settings size={24} aria-hidden="true" focusable="false" />
          </Link>
        </div>
      )}

      <header className="profile__header">
        <div className="profile__photo">
          <Avatar user={p} size={112} />
        </div>

        <div className="profile__identity">
          <h1 className="profile__name">{fullName}</h1>
          <p className="profile__username">@{p.username}</p>
          {p.tipo_usuario === 'ADM' && <p className="profile__badge">Administração</p>}
        </div>

        <div className="profile__action">
          {isOwn && (
            <button type="button" className="profile__button" onClick={() => setEditing('all')}>
              Editar perfil
            </button>
          )}
          {!isOwn && p.podeSeguir && (
            <button
              type="button"
              className={`profile__button${following ? ' profile__button--following' : ''}`}
              aria-pressed={following}
              aria-label={`${following ? 'Deixar de seguir' : 'Seguir'} ${fullName}`}
              disabled={follow.isBusy(p.id)}
              onClick={toggleFollow}
            >
              {following ? 'Seguindo' : 'Seguir'}
            </button>
          )}
        </div>

        <ul className="profile__stats">
          <li>
            <button type="button" className="profile__stat" onClick={() => setList('seguidores')}>
              <strong>{followers}</strong> {followers === 1 ? 'seguidor' : 'seguidores'}
            </button>
          </li>
          <li>
            <button type="button" className="profile__stat" onClick={() => setList('seguindo')}>
              <strong>{p.totais.seguindo}</strong> seguindo
            </button>
          </li>
          <li className="profile__stat profile__stat--static">
            <strong>{p.totais.postagens}</strong> {p.totais.postagens === 1 ? 'postagem' : 'postagens'}
          </li>
        </ul>

        {followError && (
          <p className="profile__error" role="alert">
            {followError}
          </p>
        )}
      </header>

      <ProfileSection
        title="Sobre mim"
        isOwn={isOwn}
        isEmpty={!p.sobreMim}
        emptyHint="Conte um pouco sobre você."
        onEdit={() => setEditing('sobre')}
      >
        <ClampedText text={p.sobreMim ?? ''} />
      </ProfileSection>

      <ProfileSection
        title="Formação"
        isOwn={isOwn}
        isEmpty={!p.formacao}
        emptyHint="Informe seu curso, turma ou formação."
        onEdit={() => setEditing('formacao')}
      >
        <ClampedText text={p.formacao ?? ''} />
      </ProfileSection>

      <ProfileSection
        title="Contato"
        isOwn={isOwn}
        isEmpty={!hasContact}
        emptyHint="Adicione e-mail, telefone ou links."
        onEdit={() => setEditing('contato')}
      >
        <ContactSection contact={contact} />
      </ProfileSection>

      <section className="profile__posts" aria-labelledby="profile-posts-title">
        <h2 id="profile-posts-title" className="profile__posts-title">
          Postagens
        </h2>
        <PostFeed
          key={p.username}
          autor={p.username}
          newPost={isOwnRoute ? lastPublished : undefined}
          empty={
            isOwn ? (
              <EmptyState title="Você ainda não publicou nada">As suas postagens aparecerão aqui.</EmptyState>
            ) : (
              <EmptyState title="Nenhuma postagem ainda">
                Quando {p.nome} publicar, as postagens aparecerão aqui.
              </EmptyState>
            )
          }
        />
      </section>

      {list && (
        <FollowListModal
          username={p.username}
          side={list}
          onClose={() => setList(null)}
          onChanged={() => load(true)}
        />
      )}

      {editing && <EditProfileModal profile={p} scope={editing} onClose={() => setEditing(null)} onSaved={handleSaved} />}
    </>
  );
}
