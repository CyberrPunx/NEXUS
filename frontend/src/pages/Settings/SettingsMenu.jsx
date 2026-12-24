import { ChevronRight, LogOut } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import PlanMenuSection from '../../components/PlanMenuSection/PlanMenuSection.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { SETTINGS_GROUPS } from '../../config/settingsMenu.js';
import { useLogout } from '../../hooks/useLogout.js';
import './Settings.css';

/**
 * Lista de grupos de Configurações (padrão Instagram/X): cada linha abre uma subpágina.
 * O grupo "Administração" só aparece para administradores (conforto visual: quem protege
 * de verdade é o servidor). "Sair" é uma ação, por isso é um botão e não um link.
 */
export default function SettingsMenu() {
  const { user } = useAuth();
  const logout = useLogout();
  const isAdmin = user?.tipo_usuario === 'ADM';

  const groups = SETTINGS_GROUPS.filter((group) => !group.adminOnly || isAdmin);

  return (
    <nav className="settings-menu" aria-label="Configurações">
      <p className="settings-menu__title" aria-hidden="true">
        Configurações
      </p>

      {groups.map((group) => (
        <section key={group.key} className="settings-menu__group" aria-labelledby={`settings-group-${group.key}`}>
          <h2 id={`settings-group-${group.key}`} className="settings-menu__group-title">
            {group.title}
          </h2>

          <ul className="settings-menu__list">
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <li key={item.key}>
                  <NavLink
                    to={item.to}
                    className={({ isActive }) => `settings-menu__item${isActive ? ' is-active' : ''}`}
                  >
                    <Icon className="settings-menu__icon" aria-hidden="true" focusable="false" size={22} />
                    <span className="settings-menu__text">
                      <span className="settings-menu__label-row">
                        <span className="settings-menu__label">{item.label}</span>
                        {item.soon && <span className="settings-menu__badge">Em breve</span>}
                      </span>
                      <span className="settings-menu__desc">{item.description}</span>
                    </span>
                    <ChevronRight className="settings-menu__chevron" aria-hidden="true" focusable="false" size={20} />
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {/* Só o administrador principal vê o plano atual (antes do "Sair") */}
      <PlanMenuSection isAdmin={isAdmin} userId={user?.id} />

      <section className="settings-menu__group">
        <ul className="settings-menu__list">
          <li>
            <button type="button" className="settings-menu__item settings-menu__item--danger" onClick={logout}>
              <LogOut className="settings-menu__icon" aria-hidden="true" focusable="false" size={22} />
              <span className="settings-menu__text">
                <span className="settings-menu__label">Sair</span>
              </span>
            </button>
          </li>
        </ul>
      </section>
    </nav>
  );
}
