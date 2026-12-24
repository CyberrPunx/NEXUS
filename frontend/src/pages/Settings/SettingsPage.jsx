import { ArrowLeft } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../config/routes.js';
import './Settings.css';

/**
 * Moldura de toda subpágina de Configurações: cabeçalho com seta de voltar e título.
 * A seta só aparece no celular e no tablet (no desktop a lista já está ao lado).
 */
export default function SettingsPage({ title, children }) {
  return (
    <article className="settings-page">
      <header className="settings-page__header sticky-bar">
        <Link to={ROUTES.settings} className="settings-page__back" aria-label="Voltar para Configurações">
          <ArrowLeft aria-hidden="true" focusable="false" size={22} />
        </Link>
        <h2 className="settings-page__title">{title}</h2>
      </header>

      <div className="settings-page__body">{children}</div>
    </article>
  );
}
