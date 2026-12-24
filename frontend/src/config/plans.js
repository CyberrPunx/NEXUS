import { GraduationCap, Gem, Headset, Landmark, MessageSquare, Puzzle, ShieldCheck, Star, Users } from 'lucide-react';

/**
 * Planos de assinatura do Nexus (por enquanto SÓ para consulta na tela: não há pagamento,
 * contratação, troca de plano nem restrição de recursos).
 *
 * Os valores são textos prontos, exatamente como estão na proposta comercial, para a tela
 * nunca recalcular (e arredondar) nada por conta própria.
 */
export const PLANS = [
  {
    key: 'campus',
    name: 'Campus',
    icon: GraduationCap,
    monthly: 'R$ 499,90',
    annual: { discount: '12%', discountValue: 'R$ 59,99', monthly: 'R$ 439,92' },
    features: [
      { icon: Users, text: 'Até 2.000 alunos' },
      { icon: ShieldCheck, text: 'Até 10 administradores' },
      { icon: MessageSquare, text: 'Publicações e interações' },
      { icon: Landmark, text: 'Perfis institucionais' },
      { icon: Headset, text: 'Suporte padrão' },
    ],
  },
  {
    key: 'campus-pro',
    name: 'Campus Pro',
    icon: Gem,
    monthly: 'R$ 1.999,90',
    annual: { discount: '12%', discountValue: 'R$ 239,99', monthly: 'R$ 1.759,92' },
    features: [
      { icon: Users, text: 'Alunos ilimitados' },
      { icon: ShieldCheck, text: 'Administradores ilimitados' },
      { icon: Star, text: 'Todos os recursos da plataforma' },
      { icon: Headset, text: 'Suporte prioritário' },
      { icon: Puzzle, text: 'Possibilidade de integrações' },
    ],
  },
];

/** Plano atual da instituição (fixo por enquanto; vira dado do servidor quando houver contratação). */
export const CURRENT_PLAN_KEY = 'campus-pro';

export const CURRENT_PLAN = PLANS.find((plan) => plan.key === CURRENT_PLAN_KEY);
