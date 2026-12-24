import { NavLink } from 'react-router-dom';
import { NOTIFICATIONS } from '../../config/navigation.js';
import { useNotificationAlert } from '../../contexts/NotificationAlertContext.jsx';
import BrandLink from '../BrandLink/BrandLink.jsx';
import NavIcon from '../NavIcon/NavIcon.jsx';
import './MobileHeader.css';

/** Cabeçalho do celular: logo à esquerda e notificações à direita. */
export default function MobileHeader() {
  const { hasNew } = useNotificationAlert();
  return (
    <header className="mobile-header">
      <BrandLink className="mobile-header__brand" />

      <NavLink
        to={NOTIFICATIONS.to}
        aria-label={hasNew ? `${NOTIFICATIONS.label} (há novas)` : NOTIFICATIONS.label}
        className={({ isActive }) => `mobile-header__bell${isActive ? ' is-active' : ''}`}
      >
        {({ isActive }) => <NavIcon item={NOTIFICATIONS} isActive={isActive} />}
      </NavLink>
    </header>
  );
}
