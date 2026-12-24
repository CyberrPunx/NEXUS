import { ArrowLeft } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import NoticeCard from '../../components/NoticeCard/NoticeCard.jsx';
import { ROUTES } from '../../config/routes.js';
import { useComposer } from '../../contexts/ComposerContext.jsx';
import { useNoticeFab } from '../../hooks/useNoticeFab.js';
import { useNow } from '../../hooks/useNow.js';
import { getNotice, parseNoticeError } from '../../services/noticeService.js';
import '../Post/PostPage.css';

/**
 * Página de um aviso (/aviso/:id). Sem comentários: no desktop a segunda coluna continua sendo a
 * busca e "Descubra novos perfis" (o layout é o das páginas normais). O servidor devolve 404 para aviso
 * inexistente ou excluído.
 */
export default function NoticePage() {
  const { id } = useParams();
  // `key`: ao trocar de aviso tudo recomeça do zero.
  return <NoticePageContent key={id} id={id} />;
}

function NoticePageContent({ id }) {
  const navigate = useNavigate();
  const location = useLocation();
  const now = useNow();
  const { lastNotice } = useComposer();
  const mountedAt = useRef(Date.now());
  const [state, setState] = useState({ status: 'loading', notice: null, message: '' }); // loading | ready | notfound | error
  useNoticeFab();

  const load = useCallback(async () => {
    if (!/^\d+$/.test(id)) {
      setState({ status: 'notfound', notice: null, message: '' });
      return;
    }
    setState({ status: 'loading', notice: null, message: '' });
    try {
      const { aviso } = await getNotice(id);
      setState({ status: 'ready', notice: aviso, message: '' });
    } catch (err) {
      if (err?.status === 404) setState({ status: 'notfound', notice: null, message: '' });
      else setState({ status: 'error', notice: null, message: parseNoticeError(err).message });
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Se o administrador publica um aviso novo pelo botão flutuante estando aqui, vai para o mural vê-lo.
  useEffect(() => {
    if (lastNotice && lastNotice.at >= mountedAt.current) navigate(ROUTES.notices);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastNotice]);

  // Voltar: à tela anterior (mural, notificações...); se a pessoa abriu o link direto, ao Mural de Avisos.
  function goBack() {
    if (location.key !== 'default') navigate(-1);
    else navigate(ROUTES.notices);
  }

  return (
    <>
      <div className="sticky-bar postpage__bar">
        <button type="button" className="postpage__back" aria-label="Voltar" onClick={goBack}>
          <ArrowLeft aria-hidden="true" focusable="false" size={22} />
        </button>
        <h1 className="postpage__title">Aviso</h1>
      </div>

      {state.status === 'loading' && (
        <div aria-busy="true">
          <p className="sr-only" role="status">
            Carregando aviso...
          </p>
          <div className="postpage__skeleton" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
        </div>
      )}

      {state.status === 'notfound' && (
        <>
          <EmptyState title="Aviso não encontrado">Ele pode ter sido excluído ou não estar mais disponível.</EmptyState>
          <p className="postpage__center">
            <Link className="postpage__button" to={ROUTES.notices}>
              Ir para o Mural de Avisos
            </Link>
          </p>
        </>
      )}

      {state.status === 'error' && (
        <div className="postpage__center">
          <p role="alert" className="postpage__error-text">
            {state.message}
          </p>
          <button type="button" className="postpage__button" onClick={load}>
            Tentar novamente
          </button>
        </div>
      )}

      {state.status === 'ready' && (
        <NoticeCard notice={state.notice} now={now} detail onDeleted={() => navigate(ROUTES.notices, { replace: true })} />
      )}
    </>
  );
}
