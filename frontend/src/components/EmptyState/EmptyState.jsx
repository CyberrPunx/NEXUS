import './EmptyState.css';

/** Mensagem exibida quando uma lista ainda não tem nada para mostrar. */
export default function EmptyState({ title, children }) {
  return (
    <div className="empty-state">
      <p className="empty-state__title">{title}</p>
      {children && <p className="empty-state__text">{children}</p>}
    </div>
  );
}
