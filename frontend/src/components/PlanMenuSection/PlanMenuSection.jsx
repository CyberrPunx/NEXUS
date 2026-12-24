import { ChevronRight, Gem } from 'lucide-react';
import { useState } from 'react';
import { CURRENT_PLAN } from '../../config/plans.js';
import { usePrimaryAdmin } from '../../hooks/usePrimaryAdmin.js';
import PlansModal from '../PlansModal/PlansModal.jsx';
import './PlanMenuSection.css';

/**
 * Item "Plano atual" do menu de Configurações, logo antes do "Sair".
 * Só aparece para o administrador PRINCIPAL (o servidor diz quem é); abre a janela com os planos.
 * Usa as mesmas classes do menu (settings-menu__*) para ficar igual às outras linhas.
 */
export default function PlanMenuSection({ isAdmin, userId }) {
  const isPrimary = usePrimaryAdmin(isAdmin, userId);
  const [open, setOpen] = useState(false);

  if (!isPrimary) return null;

  return (
    <section className="settings-menu__group" aria-labelledby="settings-group-plan">
      <h2 id="settings-group-plan" className="settings-menu__group-title">
        Assinatura
      </h2>

      <ul className="settings-menu__list">
        <li>
          <button type="button" className="settings-menu__item" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            <Gem className="settings-menu__icon plan-menu__icon" aria-hidden="true" focusable="false" size={22} />
            <span className="settings-menu__text">
              <span className="settings-menu__label-row">
                <span className="settings-menu__label">Plano atual</span>
                <span className="plan-menu__chip">{CURRENT_PLAN.name}</span>
              </span>
              <span className="settings-menu__desc">Veja os planos de assinatura do Nexus</span>
            </span>
            <ChevronRight className="settings-menu__chevron" aria-hidden="true" focusable="false" size={20} />
          </button>
        </li>
      </ul>

      {open && <PlansModal onClose={() => setOpen(false)} />}
    </section>
  );
}
