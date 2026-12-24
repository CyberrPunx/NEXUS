import EmptyState from '../../components/EmptyState/EmptyState.jsx';

/** Lado direito de /configuracoes no desktop, enquanto nenhuma opção foi escolhida. */
export default function SettingsIndex() {
  return (
    <div className="settings-page__body">
      <EmptyState title="Escolha uma opção">Selecione um item da lista ao lado para ver os detalhes.</EmptyState>
    </div>
  );
}
