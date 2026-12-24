import { BellDot } from 'lucide-react';
import { useNotificationAlert } from '../../contexts/NotificationAlertContext.jsx';
import Avatar from '../Avatar/Avatar.jsx';

/**
 * Ícone de um item do menu.
 * - Perfil: foto do usuário (ou ícone padrão de pessoa, se não tiver foto).
 * - Demais: ícone da biblioteca, mais "grosso" quando a seção está selecionada.
 */
export default function NavIcon({ item, user, isActive, size = 26 }) {
  const { hasNew } = useNotificationAlert();
  if (item.key === 'profile') {
    return <Avatar user={user} size={size + 2} className={isActive ? 'avatar--ring' : ''} />;
  }

  const Icon = item.key === 'notifications' && hasNew ? BellDot : item.icon;
  return <Icon aria-hidden="true" focusable="false" size={size} strokeWidth={isActive ? 2.75 : 2} />;
}
