import { Outlet, useLocation } from 'react-router-dom';
import { ROUTES } from '../../config/routes.js';
import { ComposerProvider } from '../../contexts/ComposerContext.jsx';
import { NotificationAlertProvider } from '../../contexts/NotificationAlertContext.jsx';
import { FollowProvider } from '../../contexts/FollowContext.jsx';
import { useMediaQuery } from '../../hooks/useMediaQuery.js';
import BottomNav from '../BottomNav/BottomNav.jsx';
import ComposeFab from '../ComposeFab/ComposeFab.jsx';
import MobileHeader from '../MobileHeader/MobileHeader.jsx';
import RightColumn from '../RightColumn/RightColumn.jsx';
import SideNav from '../SideNav/SideNav.jsx';
import './AppLayout.css';

/**
 * Moldura de TODAS as páginas internas (depois do login).
 *
 *  Celular  (até 767px):  cabeçalho + conteúdo + menu inferior + botão flutuante
 *  Tablet   (768–1099px): menu lateral só com ícones + conteúdo
 *  Desktop  (1100px+):    menu lateral com nomes + conteúdo + coluna de busca/sugestões
 *
 * Menus e botões são montados sempre e o CSS mostra ou esconde cada parte conforme a largura;
 * só a coluna da direita (que busca dados) é montada apenas no desktop.
 * Cada página só precisa renderizar o próprio conteúdo (entra no <Outlet />).
 *
 * Exceção: em Configurações (/configuracoes e subpáginas) o desktop não mostra a coluna da direita;
 * a área central fica mais larga para caber a lista de opções ao lado da opção escolhida.
 * A página de uma postagem (/postagem/:id) segue o layout normal: postagem e comentários na coluna central,
 * busca e "Descubra novos perfis" na coluna da direita.
 */
export default function AppLayout() {
  // A coluna da direita só existe no desktop: no celular e no tablet nem é montada
  // (assim não busca sugestões à toa). O CSS dela continua como segunda garantia.
  const isDesktop = useMediaQuery('(min-width: 1100px)');

  const { pathname } = useLocation();
  const isSettings = pathname === ROUTES.settings || pathname.startsWith(`${ROUTES.settings}/`);
  const isWide = isSettings;

  return (
    <FollowProvider>
      <NotificationAlertProvider>
      <ComposerProvider>
        <a className="skip-link" href="#conteudo">
          Pular para o conteúdo
        </a>

        <div className={`app-shell${isWide ? ' app-shell--wide' : ''}`}>
          <MobileHeader />
          <SideNav />

          <main id="conteudo" className="app-main" tabIndex={-1}>
            <Outlet />
          </main>

          {isDesktop && !isWide && <RightColumn />}
          <BottomNav />
          <ComposeFab />
        </div>
      </ComposerProvider>
      </NotificationAlertProvider>
    </FollowProvider>
  );
}
