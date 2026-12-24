import {
  Bell,
  Bookmark,
  House,
  Megaphone,
  Search,
  Settings,
  SquarePen,
  User,
} from 'lucide-react';
import { ROUTES } from './routes.js';

// Itens de navegação em um só lugar (rótulo, rota e ícone).
const HOME = { key: 'home', to: ROUTES.home, label: 'Página Inicial', icon: House };
const NOTICES = { key: 'notices', to: ROUTES.notices, label: 'Mural de Avisos', icon: Megaphone };
const SEARCH = { key: 'search', to: ROUTES.search, label: 'Buscar', icon: Search };
const NOTIFICATIONS = { key: 'notifications', to: ROUTES.notifications, label: 'Notificações', icon: Bell };
const SAVED = { key: 'saved', to: ROUTES.saved, label: 'Salvos', icon: Bookmark };
// O ícone de Perfil é trocado pela foto do usuário (veja NavIcon); este é só o reserva.
// `end`: só fica selecionado em /perfil (o perfil de outra pessoa, /perfil/maria, não é o MEU perfil).
const PROFILE = { key: 'profile', to: ROUTES.profile, label: 'Perfil', icon: User, end: true };
const SETTINGS = { key: 'settings', to: ROUTES.settings, label: 'Configurações', icon: Settings };
// "Postar" não leva a outra página: abre o compositor de postagem.
const POST = { key: 'post', type: 'action', label: 'Postar', icon: SquarePen };

export { NOTIFICATIONS };

// Menu lateral (tablet e desktop). No desktop a busca fica na segunda coluna,
// por isso "Buscar" é escondido lá (hideOnDesktop).
export const SIDE_NAV_ITEMS = [
  HOME,
  NOTICES,
  { ...SEARCH, hideOnDesktop: true },
  NOTIFICATIONS,
  SAVED,
  PROFILE,
  POST,
  SETTINGS,
];

// Menu inferior (celular). As notificações ficam no cabeçalho.
export const BOTTOM_NAV_ITEMS = [HOME, NOTICES, SEARCH, SAVED, PROFILE];
