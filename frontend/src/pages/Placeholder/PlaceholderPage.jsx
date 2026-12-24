import './PlaceholderPage.css';

/**
 * Página interna que ainda será construída (Mural de Avisos, Notificações, Salvos...).
 * Existe para a navegação já funcionar e mostrar qual seção está selecionada.
 */
export default function PlaceholderPage({ title, children }) {
  return (
    <section className="placeholder">
      <h1 className="placeholder__title">{title}</h1>
      <p className="placeholder__text">Esta página está em construção.</p>
      {children}
    </section>
  );
}
