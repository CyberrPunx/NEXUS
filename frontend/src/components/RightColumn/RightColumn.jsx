import { useUserSearch } from '../../hooks/useUserSearch.js';
import SearchField from '../SearchField/SearchField.jsx';
import UserSearchResults from '../UserSearchResults/UserSearchResults.jsx';
import WhoToFollow from '../WhoToFollow/WhoToFollow.jsx';
import './RightColumn.css';

/**
 * Segunda coluna (só no desktop): busca de perfis e sugestões de quem seguir.
 * Com algo digitado no campo, os resultados da busca ocupam o lugar das sugestões;
 * apagando o texto, as sugestões voltam. Aparece em todas as páginas internas, pois fica no AppLayout.
 */
export default function RightColumn() {
  const search = useUserSearch();

  return (
    <aside className="right-column" aria-label="Busca e sugestões">
      <SearchField
        className="right-column__search"
        value={search.query}
        onChange={search.setQuery}
        onSubmit={search.flush}
      />
      {search.active ? <UserSearchResults search={search} /> : <WhoToFollow />}
    </aside>
  );
}
