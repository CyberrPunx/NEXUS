import { useState, useSyncExternalStore } from 'react';
import { getTheme, setTheme, subscribeTheme } from '../../utils/theme.js';
import SettingsPage from './SettingsPage.jsx';
import './Appearance.css';

// Os temas oferecidos. A miniatura de cada um usa o próprio data-theme (veja styles/variables.css),
// então sempre mostra as cores de verdade, sem repetir nenhuma cor aqui.
const THEME_OPTIONS = [
  { id: 'dark', label: 'Escuro', description: 'Fundo azul-escuro, o visual padrão do Nexus.' },
  { id: 'light', label: 'Claro', description: 'Fundo claro, com o mesmo azul do Nexus.' },
];

/**
 * Configurações > Aparência (todos os usuários).
 * Escolher o tema claro ou escuro. A troca é imediata e vale para a interface toda; a escolha fica
 * guardada só neste navegador (localStorage), por isso vale apenas para este aparelho.
 */
export default function AppearanceSettings() {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, getTheme);
  const [announcement, setAnnouncement] = useState('');

  function handleChange(option) {
    setTheme(option.id);
    setAnnouncement(`Tema ${option.label.toLowerCase()} ativado.`);
  }

  return (
    <SettingsPage title="Aparência">
      <section className="settings-card" aria-labelledby="appearance-title">
        <h3 id="appearance-title" className="settings-card__title">
          Tema
        </h3>
        <p className="settings-card__text">
          Personalize a aparência do Nexus escolhendo entre o tema claro ou escuro, de acordo com sua preferência.
        </p>

        <fieldset className="theme-picker">
          <legend className="sr-only">Tema da interface</legend>
          {THEME_OPTIONS.map((option) => (
            <label key={option.id} className="theme-option">
              <input
                type="radio"
                name="theme"
                value={option.id}
                className="theme-option__input"
                checked={theme === option.id}
                onChange={() => handleChange(option)}
                aria-labelledby={`theme-${option.id}-name`}
                aria-describedby={`theme-${option.id}-desc`}
              />
              <span className="theme-option__body">
                <span className="theme-preview" data-theme={option.id} aria-hidden="true">
                  <span className="theme-preview__bar" />
                  <span className="theme-preview__row">
                    <span className="theme-preview__avatar" />
                    <span className="theme-preview__lines">
                      <span />
                      <span />
                    </span>
                  </span>
                  <span className="theme-preview__button" />
                </span>
                <span className="theme-option__label">
                  <span className="theme-option__radio" aria-hidden="true" />
                  <span id={`theme-${option.id}-name`} className="theme-option__name">
                    {option.label}
                  </span>
                </span>
                <span id={`theme-${option.id}-desc`} className="theme-option__desc">
                  {option.description}
                </span>
              </span>
            </label>
          ))}
        </fieldset>

        <p className="sr-only" role="status">
          {announcement}
        </p>
      </section>
    </SettingsPage>
  );
}
