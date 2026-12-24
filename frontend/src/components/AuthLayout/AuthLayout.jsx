import { Link } from 'react-router-dom';
import Logo from '../Logo/Logo.jsx';
import { ROUTES } from '../../config/routes.js';
import './AuthLayout.css';

/**
 * Moldura das telas públicas (Login, Criar conta, Recuperar senha):
 * card dividido com a identidade à esquerda e o conteúdo à direita.
 *
 * - title: título (h1) da página.
 * - wide: card mais largo, para formulários longos.
 * - logoLinksToLogin: transforma o logo em link para o login.
 */
export default function AuthLayout({ title, children, wide = false, logoLinksToLogin = false }) {
    return (
        <main className="auth-page">
            <section className={`auth-card${wide ? ' auth-card--wide' : ''}`}>
                <div className="auth-card__brand">
                    <p className="auth-card__welcome">Bem-vindo(a) ao</p>

                    {logoLinksToLogin ? (
                        <Link
                            to={ROUTES.login}
                            className="auth-card__logo-link"
                            aria-label="NEXUS: voltar para o login"
                        >
                            <Logo />
                        </Link>
                    ) : (
                        <Logo />
                    )}

                    <p className="auth-card__slogan">Conectando você ao seu futuro</p>
                </div>

                <div className="auth-card__content">
                    <h1 className="auth-card__title">{title}</h1>
                    {children}
                    <footer className="auth-card__footer">
                        © {new Date().getFullYear()} NEXUS. Todos os Direitos Reservados.
                    </footer>
                </div>
            </section>
        </main>
    );
}