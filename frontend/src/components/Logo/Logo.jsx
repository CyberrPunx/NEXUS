import logoSrc from '../../assets/images/nexus_logo.png';
import './Logo.css';

export default function Logo({ className = '' }) {
  return (
    <div className={`logo ${className}`.trim()}>
      <img className="logo__img" src={logoSrc} alt="Logo NEXUS" />
    </div>
  );
}