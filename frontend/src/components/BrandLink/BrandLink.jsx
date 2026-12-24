import { Link } from 'react-router-dom';
import Logo from '../Logo/Logo.jsx';
import { ROUTES } from '../../config/routes.js';
import './BrandLink.css';

/**
 * Logo do NEXUS que leva à Página Inicial. Use em TODAS as telas de depois do login.
 * (Nas telas públicas o logo continua como está: sem link, ou voltando ao login.)
 * A imagem do logo já traz o símbolo e o nome NEXUS.
 */
export default function BrandLink({ className = '' }) {
  return (
    <Link
      to={ROUTES.home}
      className={`brand-link ${className}`.trim()}
      aria-label="NEXUS: ir para a Página Inicial"
    >
      <Logo />
    </Link>
  );
}
