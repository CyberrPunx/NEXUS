import { Navigate } from 'react-router-dom';
import SearchField from '../../components/SearchField/SearchField.jsx';
import UserSearchResults from '../../components/UserSearchResults/UserSearchResults.jsx';
import WhoToFollow from '../../components/WhoToFollow/WhoToFollow.jsx';
import { ROUTES } from '../../config/routes.js';
import { useMediaQuery } from '../../hooks/useMediaQuery.js';
import { useUserSearch } from '../../hooks/useUserSearch.js';
import './Search.css';

/**
 * Buscar: existe só no celular e no tablet. No desktop a busca fica na coluna da direita (RightColumn),
 * então quem está aqui e passa para o layout desktop (redimensionar a janela, girar o aparelho,
 * abrir /buscar direto) vai para a Página Inicial.
 *
 * Campo vazio: "Descubra novos perfis" (sugestões de quem ainda não é seguido).
 * Com texto: resultados da busca de perfis.
 */
export default function Search() {
  const isDesktop = useMediaQuery('(min-width: 1100px)'); // mesma largura usada pelo AppLayout
  if (isDesktop) return <Navigate to={ROUTES.home} replace />;
  return <SearchPage />;
}

// Separado para que a busca (e as sugestões) só sejam montadas fora do desktop.
function SearchPage() {
  const search = useUserSearch();

  return (
    <section className="search-page">
      <h1 className="search-page__title">Buscar</h1>
      <SearchField className="search-page__field" value={search.query} onChange={search.setQuery} onSubmit={search.flush} />
      <div className="search-page__content">{search.active ? <UserSearchResults search={search} /> : <WhoToFollow />}</div>
    </section>
  );
}
