import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import ComposerModal from '../components/ComposerModal/ComposerModal.jsx';
import NoticeComposerModal from '../components/NoticeComposerModal/NoticeComposerModal.jsx';

const ComposerContext = createContext(null);

/**
 * Controla a janela de "Nova postagem". Qualquer botão de "Postar" (menu lateral,
 * botão flutuante, card da Página Inicial) usa useComposer().openComposer().
 *
 * `lastPublished` ({ post, at }) guarda a última postagem publicada nesta sessão:
 * a Página Inicial usa para colocá-la no topo do feed sem recarregar.
 *
 * `commentHandler`: a página de uma postagem registra aqui a função que abre a janela de
 * comentário (registerCommentHandler); enquanto existir, o botão flutuante do celular vira
 * "Comentar" em vez de "Criar postagem".
 *
 * Avisos (Mural): `openNoticeComposer` abre a janela "Novo aviso" (só administradores; o servidor confere) e
 * `lastNotice` ({ notice, at }) guarda o último aviso publicado, para o mural colocá-lo no topo.
 * `fab`: as páginas do Mural registram ('notice' = botão "Criar aviso", administrador; 'hidden' = sem botão
 * flutuante, demais usuários) com registerFab; sem registro, vale o comportamento normal.
 */
export function ComposerProvider({ children }) {
  const [isOpen, setIsOpen] = useState(false);
  const [lastPublished, setLastPublished] = useState(null);
  const [commentHandler, setCommentHandler] = useState(null);
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [lastNotice, setLastNotice] = useState(null);
  const [fab, setFab] = useState(null); // null | 'notice' | 'hidden'
  const openComposer = useCallback(() => setIsOpen(true), []);
  const closeComposer = useCallback(() => setIsOpen(false), []);
  const notifyPublished = useCallback((post) => setLastPublished({ post, at: Date.now() }), []);
  const openNoticeComposer = useCallback(() => setNoticeOpen(true), []);
  const closeNoticeComposer = useCallback(() => setNoticeOpen(false), []);
  const notifyNoticePublished = useCallback((notice) => setLastNotice({ notice, at: Date.now() }), []);
  const registerFab = useCallback((mode) => setFab(mode), []);
  // (fn) => setX(() => fn): o React chamaria uma função passada direto; assim ela é guardada como valor.
  const registerCommentHandler = useCallback((fn) => setCommentHandler(() => fn), []);

  const value = useMemo(
    () => ({
      isOpen,
      openComposer,
      closeComposer,
      lastPublished,
      commentHandler,
      registerCommentHandler,
      openNoticeComposer,
      lastNotice,
      fab,
      registerFab,
    }),
    [
      isOpen,
      openComposer,
      closeComposer,
      lastPublished,
      commentHandler,
      registerCommentHandler,
      openNoticeComposer,
      lastNotice,
      fab,
      registerFab,
    ],
  );

  return (
    <ComposerContext.Provider value={value}>
      {children}
      <ComposerModal open={isOpen} onClose={closeComposer} onPublished={notifyPublished} />
      <NoticeComposerModal open={noticeOpen} onClose={closeNoticeComposer} onPublished={notifyNoticePublished} />
    </ComposerContext.Provider>
  );
}

export function useComposer() {
  const context = useContext(ComposerContext);
  if (!context) throw new Error('useComposer deve ser usado dentro de <ComposerProvider>');
  return context;
}
