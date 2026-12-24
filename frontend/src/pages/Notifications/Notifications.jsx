import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import ConfirmDialog from '../../components/PostDialogs/ConfirmDialog.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import NotificationItem from '../../components/NotificationItem/NotificationItem.jsx';
import Tabs from '../../components/Tabs/Tabs.jsx';
import { useNotificationAlert } from '../../contexts/NotificationAlertContext.jsx';
import { useFollow } from '../../contexts/FollowContext.jsx';
import { useNotifications } from '../../hooks/useNotifications.js';
import { useNow } from '../../hooks/useNow.js';
import '../../components/PostFeed/PostFeed.css';
import './Notifications.css';

const TABS = [
  { id: 'todas', label: 'Todas' },
  { id: 'interacoes', label: 'Interações' },
  { id: 'seguidores', label: 'Seguidores' },
  { id: 'avisos', label: 'Avisos' },
];

const EMPTY = {
  todas: ['Nenhuma notificação', 'Curtidas, comentários, novos seguidores e avisos aparecem aqui.'],
  interacoes: ['Nenhuma interação ainda', 'Curtidas e comentários nas suas postagens, e novas postagens de quem você segue.'],
  seguidores: ['Nenhum seguidor novo', 'Quando alguém começar a seguir você, aparece aqui.'],
  avisos: ['Nenhum aviso novo', 'Quando a administração publicar um aviso, ele aparece aqui.'],
};

/**
 * Notificações. Abas: Todas, Interações (curtidas, comentários e postagens de quem você segue),
 * Seguidores e Avisos; a escolhida fica na URL (/notificacoes?aba=avisos).
 * Excluir uma (X) e "Limpar tudo" mudam a tela na hora e valem no servidor.
 */
export default function Notifications() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('aba');
  const tab = TABS.some((item) => item.id === requested) ? requested : 'todas';

  const now = useNow();
  const { toggle } = useFollow();
  const { markSeen } = useNotificationAlert();
  const list = useNotifications(tab);
  const { items, status, hasMore, moreError, loadingMore, load } = list;
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [followError, setFollowError] = useState('');
  const sentinelRef = useRef(null);

  // Abrir a página = ver as notificações: o sino volta ao normal.
  useEffect(() => {
    markSeen();
  }, [markSeen]);

  function selectTab(id) {
    setParams(id === 'todas' ? {} : { aba: id }, { replace: true });
  }

  async function handleToggleFollow(id, current) {
    setFollowError('');
    const result = await toggle(id, current);
    if (!result.ok && !result.skipped) setFollowError(result.message);
  }

  // Se as exclusões esvaziaram a tela mas ainda há mais no servidor, busca a próxima página.
  useEffect(() => {
    if (status === 'ready' && items.length === 0 && hasMore && !moreError) load(false);
  }, [status, items.length, hasMore, moreError, load]);

  // Rolagem infinita
  const canAutoLoad = status === 'ready' && hasMore && !moreError;
  useEffect(() => {
    const target = sentinelRef.current;
    if (!canAutoLoad || !target || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) load(false);
      },
      { rootMargin: '400px 0px' },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [canAutoLoad, load, items.length]);

  const canClear = status === 'ready' && (items.length > 0 || hasMore);
  const [emptyTitle, emptyText] = EMPTY[tab];
  const alertMessage = list.actionError || followError;

  return (
    <>
      <div className="sticky-bar">
        <div className="notifications__head">
          <h1 className="notifications__title">Notificações</h1>
          <button type="button" className="notifications__clear" disabled={!canClear} onClick={() => setConfirmOpen(true)}>
            <Trash2 size={16} aria-hidden="true" />
            Limpar tudo
          </button>
        </div>
        <Tabs tabs={TABS} value={tab} onChange={selectTab} label="Tipos de notificação" idPrefix="notifications" />
      </div>

      <div role="tabpanel" id={`notifications-panel-${tab}`} aria-labelledby={`notifications-tab-${tab}`}>
        {alertMessage && (
          <p className="notifications__alert" role="alert">
            {alertMessage}
          </p>
        )}

        {status === 'loading' && (
          <div className="feed" aria-busy="true">
            <p className="sr-only" role="status">
              Carregando notificações...
            </p>
            {[0, 1, 2, 3].map((n) => (
              <div key={n} className="feed__skeleton" aria-hidden="true">
                <span className="feed__skeleton-avatar" />
                <span className="feed__skeleton-lines">
                  <span />
                  <span />
                </span>
              </div>
            ))}
          </div>
        )}

        {status === 'error' && (
          <div className="feed__message">
            <p role="alert">{list.error}</p>
            <button type="button" className="feed__button" onClick={() => load(true)}>
              Tentar novamente
            </button>
          </div>
        )}

        {status === 'ready' && items.length === 0 && !(hasMore && !moreError) && <EmptyState title={emptyTitle}>{emptyText}</EmptyState>}

        {status === 'ready' && items.length > 0 && (
          <ul className="notifications__list" aria-label="Notificações">
            {items.map((item) => (
              <NotificationItem key={item.id} item={item} now={now} onRemove={list.remove} onToggleFollow={handleToggleFollow} />
            ))}
          </ul>
        )}

        {canAutoLoad && <div ref={sentinelRef} className="feed__sentinel" aria-hidden="true" />}

        {loadingMore && (
          <p className="feed__loading" role="status">
            Carregando mais notificações...
          </p>
        )}

        {moreError && (
          <div className="feed__message">
            <p role="alert">{moreError}</p>
            <button type="button" className="feed__button" onClick={() => load(false)}>
              Tentar novamente
            </button>
          </div>
        )}

        {/* Sem IntersectionObserver (navegador antigo): botão manual */}
        {status === 'ready' && hasMore && !loadingMore && !moreError && typeof IntersectionObserver === 'undefined' && (
          <div className="feed__message">
            <button type="button" className="feed__button" onClick={() => load(false)}>
              Carregar mais
            </button>
          </div>
        )}
      </div>

      {confirmOpen && (
        <ConfirmDialog
          title="Limpar todas as notificações?"
          confirmLabel="Limpar tudo"
          onClose={() => setConfirmOpen(false)}
          onConfirm={() => {
            setConfirmOpen(false);
            list.clearAll(); // a lista esvazia na hora; se o servidor recusar, ela volta e um aviso aparece
          }}
        >
          Todas as suas notificações, de todas as abas, serão apagadas. Isso não pode ser desfeito.
        </ConfirmDialog>
      )}
    </>
  );
}
