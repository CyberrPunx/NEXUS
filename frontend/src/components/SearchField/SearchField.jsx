import { useId } from 'react';
import { Search } from 'lucide-react';
import './SearchField.css';

/**
 * Campo de busca (controlado: quem usa guarda o texto).
 * A busca acontece enquanto a pessoa digita; Enter busca na hora (onSubmit).
 * Veja useUserSearch e UserSearchResults.
 */
export default function SearchField({ value, onChange, onSubmit, className = '' }) {
  const inputId = useId();

  function handleSubmit(event) {
    event.preventDefault();
    onSubmit?.();
  }

  return (
    <form className={`search-field ${className}`.trim()} role="search" onSubmit={handleSubmit}>
      <label htmlFor={inputId} className="sr-only">
        Buscar perfis no NEXUS
      </label>
      <Search className="search-field__icon" aria-hidden="true" focusable="false" size={20} />
      <input
        id={inputId}
        className="search-field__input"
        type="search"
        placeholder="Buscar"
        autoComplete="off"
        enterKeyHint="search"
        maxLength={100}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </form>
  );
}
