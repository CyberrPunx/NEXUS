import { CalendarDays, Check } from 'lucide-react';
import { useId } from 'react';
import { CURRENT_PLAN, CURRENT_PLAN_KEY, PLANS } from '../../config/plans.js';
import Modal from '../Modal/Modal.jsx';
import './PlansModal.css';

/**
 * Planos de assinatura do Nexus (só visual): os dois planos lado a lado, com o plano atual
 * destacado. Fecha no X, no Esc e ao clicar fora (comportamento padrão do Modal).
 */
export default function PlansModal({ onClose }) {
  const introId = useId();

  return (
    <Modal title="Planos de assinatura" size="wide" describedBy={introId} onClose={onClose}>
      <p id={introId} className="plans__intro">
        Conheça os planos do Nexus. A sua instituição está no plano <strong>{CURRENT_PLAN.name}</strong>.
      </p>

      <div className="plans__grid">
        {PLANS.map((plan) => (
          <PlanCard key={plan.key} plan={plan} current={plan.key === CURRENT_PLAN_KEY} />
        ))}
      </div>
    </Modal>
  );
}

function PlanCard({ plan, current }) {
  const titleId = useId();
  const Icon = plan.icon;

  return (
    <article className={`plan${current ? ' plan--current' : ''}`} aria-labelledby={titleId}>
      <header className="plan__header">
        <Icon className="plan__icon" aria-hidden="true" focusable="false" size={24} />
        <h3 id={titleId} className="plan__name">
          {plan.name}
          {current && <span className="sr-only"> (plano atual)</span>}
        </h3>
        {current && (
          <span className="plan__current" aria-hidden="true">
            <Check size={14} strokeWidth={3} focusable="false" />
            Plano atual
          </span>
        )}
      </header>

      <p className="plan__price-label">Mensal</p>
      <p className="plan__price">
        <strong className="plan__amount">{plan.monthly}</strong>
        <span className="plan__per">/mês</span>
      </p>

      <ul className="plan__features">
        {plan.features.map((feature) => {
          const FeatureIcon = feature.icon;
          return (
            <li key={feature.text} className="plan__feature">
              <FeatureIcon className="plan__feature-icon" aria-hidden="true" focusable="false" size={20} />
              <span>{feature.text}</span>
            </li>
          );
        })}
      </ul>

      <div className="plan__annual">
        <CalendarDays className="plan__annual-icon" aria-hidden="true" focusable="false" size={22} />
        <div className="plan__annual-text">
          <p className="plan__annual-title">Plano anual</p>
          <p className="plan__annual-discount">
            {plan.annual.discount} de desconto ({plan.annual.discountValue})
          </p>
        </div>
        <p className="plan__annual-price">
          <strong>{plan.annual.monthly}</strong>
          <span>/mês</span>
        </p>
      </div>
    </article>
  );
}
