import { Link } from 'react-router-dom';
import { profilePath } from '../../config/routes.js';
import './ProfileLink.css';

/**
 * Link para o perfil de uma pessoa (foto, nome ou @usuário).
 *
 * - user: precisa ter `username`. Se `user.desativada`, NÃO vira link (o perfil de conta desativada não existe):
 *   mostra só o texto/foto, como um <span>.
 * - decorative: para a foto e o @usuário quando o NOME ao lado já é um link para o mesmo lugar:
 *   o clique com o mouse funciona, mas o teclado e o leitor de tela não passam pelo mesmo link 3 vezes.
 * - onNavigate: chamado ao clicar (ex.: fechar a janela de curtidas, que ficaria aberta se a pessoa
 *   já estiver na página desse perfil).
 */
export default function ProfileLink({ user, decorative = false, className = '', onNavigate, children, ...rest }) {
  const classes = `profile-link${className ? ` ${className}` : ''}`;
  if (user.desativada) {
    return (
      <span className={`${classes} profile-link--off`} aria-hidden={decorative || undefined}>
        {children}
      </span>
    );
  }

  const extra = decorative ? { tabIndex: -1, 'aria-hidden': 'true' } : {};
  return (
    <Link to={profilePath(user.username)} className={classes} onClick={onNavigate} {...extra} {...rest}>
      {children}
    </Link>
  );
}
