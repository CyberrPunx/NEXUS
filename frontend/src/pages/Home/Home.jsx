import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import PostComposerCard from '../../components/PostComposerCard/PostComposerCard.jsx';
import PostFeed from '../../components/PostFeed/PostFeed.jsx';
import Tabs from '../../components/Tabs/Tabs.jsx';
import { useComposer } from '../../contexts/ComposerContext.jsx';

const TABS = [
  { id: 'recentes', label: 'Recentes' },
  { id: 'seguindo', label: 'Seguindo' },
];

/**
 * Página Inicial.
 * - Recentes: todas as postagens.   - Seguindo: só as de quem a pessoa segue.
 * A aba escolhida fica na URL (/inicio?aba=seguindo): recarregar ou voltar mantém a aba.
 * As duas começam pela área de criar postagem.
 */
export default function Home() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('aba') === 'seguindo' ? 'seguindo' : 'recentes';
  const { lastPublished } = useComposer();
  const mountedAt = useRef(Date.now());

  function selectTab(id) {
    setParams(id === 'recentes' ? {} : { aba: id }, { replace: true });
  }

  // Ao publicar: sobe para o topo e, se a pessoa estava em "Seguindo" (onde a própria
  // postagem não aparece), volta para "Recentes" para ela ver o que acabou de publicar.
  useEffect(() => {
    if (!lastPublished || lastPublished.at < mountedAt.current) return;
    window.scrollTo({ top: 0 });
    if (tab === 'seguindo') selectTab('recentes');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastPublished]);

  const empty =
    tab === 'recentes' ? (
      <EmptyState title="Ainda não há postagens">Quando alguém publicar, as postagens aparecem aqui.</EmptyState>
    ) : (
      <EmptyState title="Nada por aqui ainda">
        As postagens de quem você segue aparecem aqui. Veja as sugestões e comece a seguir alguém.
      </EmptyState>
    );

  return (
    <>
      <h1 className="sr-only">Página Inicial</h1>

      <div className="sticky-bar">
        <Tabs tabs={TABS} value={tab} onChange={selectTab} label="Postagens" idPrefix="home" />
      </div>

      <div role="tabpanel" id={`home-panel-${tab}`} aria-labelledby={`home-tab-${tab}`}>
        <PostComposerCard />
        <PostFeed key={tab} aba={tab} empty={empty} newPost={lastPublished} />
      </div>
    </>
  );
}
