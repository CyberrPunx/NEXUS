import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import SettingsPage from './SettingsPage.jsx';

/** Opção do menu cuja tela ainda será construída. */
export default function SoonPage({ title }) {
  return (
    <SettingsPage title={title}>
      <EmptyState title="Em breve">Esta opção ainda está em construção.</EmptyState>
    </SettingsPage>
  );
}
