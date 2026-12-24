import { useState, useSyncExternalStore } from 'react';
import {
  getWidgetVisibility,
  setWidgetVisible,
  subscribeWidgetVisibility,
} from '../../utils/widgetVisibility.js';
import { resetWidgetPositions } from '../../utils/widgetPositions.js';
import SettingsPage from './SettingsPage.jsx';
import './Accessibility.css';

// Os dois recursos que podem ser ativados ou desativados (cada um por conta própria).
const WIDGET_OPTIONS = [
  {
    id: 'vlibras',
    name: 'VLibras',
    description: 'Tradutor de Libras. Quando ativado, o botão do VLibras aparece no lado esquerdo da tela.',
  },
  {
    id: 'seeb',
    name: 'SeeB',
    description:
      'Leitor e ajustes de leitura. Quando ativado, o botão do SeeB aparece no lado direito da tela. Ao desativar, as suas escolhas no SeeB ficam guardadas.',
  },
];

/**
 * Configurações > Acessibilidade (todos os usuários).
 * - Exibição: ativar ou desativar o VLibras e o SeeB (só esconde ou mostra o botão; nada é removido).
 * - Posição: restaurar a posição dos botões. As duas escolhas ficam guardadas só neste navegador
 *   (localStorage), por isso valem apenas para este aparelho.
 */
export default function AccessibilitySettings() {
  const [notice, setNotice] = useState(null); // { message, partial }
  const [announcement, setAnnouncement] = useState('');
  const visibility = useSyncExternalStore(subscribeWidgetVisibility, getWidgetVisibility, getWidgetVisibility);

  function handleToggle(option, checked) {
    setWidgetVisible(option.id, checked);
    setAnnouncement(`${option.name} ${checked ? 'ativado' : 'desativado'}.`);
  }

  function handleRestore() {
    const result = resetWidgetPositions();
    const allDone = result.vlibras && result.seeb;

    setNotice(
      allDone
        ? { message: 'Pronto! Os botões voltaram para o canto original.' }
        : {
            message:
              'As posições salvas foram apagadas, mas os botões ainda não terminaram de carregar. Se algum continuar fora do lugar, recarregue a página.',
            partial: true,
          },
    );
  }

  return (
    <SettingsPage title="Acessibilidade">
      <section className="settings-card" aria-labelledby="a11y-widgets-title">
        <h3 id="a11y-widgets-title" className="settings-card__title">
          Recursos de acessibilidade
        </h3>
        <p className="settings-card__text">
          Escolha quais recursos aparecem na tela. Cada um funciona de forma independente: ativar ou desativar um não
          muda o outro.
        </p>

        <ul className="a11y-switch-list">
          {WIDGET_OPTIONS.map((option) => {
            const checked = visibility[option.id];
            return (
              <li key={option.id}>
                <label className="a11y-switch">
                  <span className="a11y-switch__text">
                    <span className="a11y-switch__name" id={`a11y-${option.id}-name`}>
                      {option.name}
                    </span>
                    <span className="a11y-switch__desc" id={`a11y-${option.id}-desc`}>
                      {option.description}
                    </span>
                  </span>
                  <span className="a11y-switch__state" aria-hidden="true">
                    {checked ? 'Ativado' : 'Desativado'}
                  </span>
                  <span className="a11y-switch__control">
                    <input
                      type="checkbox"
                      role="switch"
                      className="a11y-switch__input"
                      checked={checked}
                      aria-labelledby={`a11y-${option.id}-name`}
                      aria-describedby={`a11y-${option.id}-desc`}
                      onChange={(event) => handleToggle(option, event.target.checked)}
                    />
                    <span className="a11y-switch__track" aria-hidden="true" />
                  </span>
                </label>
              </li>
            );
          })}
        </ul>

        <p className="sr-only" role="status">
          {announcement}
        </p>
      </section>

      <section className="settings-card" aria-labelledby="a11y-position-title">
        <h3 id="a11y-position-title" className="settings-card__title">
          Posição dos botões
        </h3>
        <p className="settings-card__text">
          O botão do VLibras (tradutor de Libras) fica no lado esquerdo da tela e o do SeeB (leitor e ajustes de
          leitura) no lado direito. Você pode arrastar os dois para onde preferir. Se algum ficou escondido ou fora do
          lugar, restaure a posição original.
        </p>
        <p className="settings-card__text">
          Só a posição é restaurada: as outras escolhas do SeeB, como tamanho do texto e contraste, não mudam.
        </p>

        {notice && (
          <p className={`settings-notice${notice.partial ? '' : ' settings-notice--success'}`} role="status">
            {notice.message}
          </p>
        )}

        <div>
          <button type="button" className="settings-btn settings-btn--primary" onClick={handleRestore}>
            Restaurar posição dos botões
          </button>
        </div>
      </section>
    </SettingsPage>
  );
}
