import { NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { useComposer } from '../../contexts/ComposerContext.jsx';
import { SIDE_NAV_ITEMS } from '../../config/navigation.js';
import BrandLink from '../BrandLink/BrandLink.jsx';
import { useNotificationAlert } from '../../contexts/NotificationAlertContext.jsx';
import NavIcon from '../NavIcon/NavIcon.jsx';
import './SideNav.css';

/**
 * Menu lateral esquerdo.
 * - Tablet: só ícones.   - Desktop: ícones + nomes (e "Buscar" some: a busca fica na 2ª coluna).
 * A troca é feita só por CSS. Não aparece no celular (lá há cabeçalho e menu inferior).
 */
export default function SideNav() {
  const { user } = useAuth();
  const { openComposer } = useComposer();
  const { hasNew } = useNotificationAlert();

  return (
    <nav className="side-nav" aria-label="Menu principal">
      <BrandLink className="side-nav__brand" />

      <ul className="side-nav__list">
        {SIDE_NAV_ITEMS.map((item) => (
          <li key={item.key} className={item.hideOnDesktop ? 'side-nav__li--hide-desktop' : undefined}>
            {item.type === 'action' ? (
              <button type="button" className="side-nav__item side-nav__item--post" onClick={openComposer}>
                <NavIcon item={item} user={user} isActive={false} />
                <span className="side-nav__label">{item.label}</span>
              </button>
            ) : (
              <NavLink
                to={item.to}
                end={item.end}
                aria-label={item.key === 'notifications' && hasNew ? `${item.label} (há novas)` : item.label}
                className={({ isActive }) => `side-nav__item${isActive ? ' is-active' : ''}`}
              >
                {({ isActive }) => (
                  <>
                    <NavIcon item={item} user={user} isActive={isActive} />
                    <span className="side-nav__label">{item.label}</span>
                  </>
                )}
              </NavLink>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
