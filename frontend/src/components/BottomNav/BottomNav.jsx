import { NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { BOTTOM_NAV_ITEMS } from '../../config/navigation.js';
import NavIcon from '../NavIcon/NavIcon.jsx';
import './BottomNav.css';

/** Menu fixo na parte de baixo (só no celular). */
export default function BottomNav() {
  const { user } = useAuth();

  return (
    <nav className="bottom-nav" aria-label="Menu principal">
      <ul className="bottom-nav__list">
        {BOTTOM_NAV_ITEMS.map((item) => (
          <li key={item.key}>
            <NavLink
              to={item.to}
              end={item.end}
              aria-label={item.label}
              className={({ isActive }) => `bottom-nav__item${isActive ? ' is-active' : ''}`}
            >
              {({ isActive }) => <NavIcon item={item} user={user} isActive={isActive} />}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
