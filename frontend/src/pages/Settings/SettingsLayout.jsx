import { Outlet, useLocation } from 'react-router-dom';
import { useMediaQuery } from '../../hooks/useMediaQuery.js';
import { ROUTES } from '../../config/routes.js';
import SettingsMenu from './SettingsMenu.jsx';
import './Settings.css';

/**
 * Moldura de /configuracoes e de todas as subpáginas (padrão Instagram/X):
 *
 *  Desktop (1100px+):    lista à esquerda e a opção escolhida à direita, lado a lado.
 *  Celular e tablet:     primeiro só a lista; ao escolher uma opção, só a subpágina
 *                        (com seta de voltar no cabeçalho dela).
 *
 * Na rota /configuracoes (sem opção escolhida) o <Outlet /> mostra o <SettingsIndex />,
 * que só é visto no desktop.
 */
export default function SettingsLayout() {
  const isDesktop = useMediaQuery('(min-width: 1100px)');
  const { pathname } = useLocation();
  const atIndex = pathname.replace(/\/+$/, '') === ROUTES.settings;

  return (
    <div className={`settings${isDesktop ? ' settings--split' : ''}`}>
      {/* Título da página para leitores de tela (o título visível fica dentro do menu). */}
      <h1 className="sr-only">Configurações</h1>

      {isDesktop ? (
        <>
          <div className="settings__menu">
            <SettingsMenu />
          </div>
          <div className="settings__detail">
            <Outlet />
          </div>
        </>
      ) : atIndex ? (
        <SettingsMenu />
      ) : (
        <Outlet />
      )}
    </div>
  );
}
