import { Navigate, Route, Routes } from 'react-router-dom';
import AccessibilityWidgets from './components/AccessibilityWidgets/AccessibilityWidgets.jsx';
import AppLayout from './components/AppLayout/AppLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute/ProtectedRoute.jsx';
import { AuthProvider } from './contexts/AuthContext.jsx';
import CreateAccount from './pages/CreateAccount/CreateAccount.jsx';
import Home from './pages/Home/Home.jsx';
import Login from './pages/Login/Login.jsx';
import Notice from './pages/Notice/NoticePage.jsx';
import RecoverPassword from './pages/RecoverPassword/RecoverPassword.jsx';
import Notifications from './pages/Notifications/Notifications.jsx';
import Notices from './pages/Notices/Notices.jsx';
import PostPage from './pages/Post/PostPage.jsx';
import PlaceholderPage from './pages/Placeholder/PlaceholderPage.jsx';
import Profile from './pages/Profile/Profile.jsx';
import Saved from './pages/Saved/Saved.jsx';
import Search from './pages/Search/Search.jsx';
import AccountSettings from './pages/Settings/AccountSettings.jsx';
import AccessibilitySettings from './pages/Settings/AccessibilitySettings.jsx';
import AppearanceSettings from './pages/Settings/AppearanceSettings.jsx';
import AdminAdmins from './pages/Settings/AdminAdmins.jsx';
import AdminHistory from './pages/Settings/AdminHistory.jsx';
import AdminPosts from './pages/Settings/AdminPosts.jsx';
import AdminStudents from './pages/Settings/AdminStudents.jsx';
import AdminCommunityRule from './pages/Settings/AdminCommunityRule.jsx';
import CommunityRule from './pages/Settings/CommunityRule.jsx';
import RequireAdmin from './pages/Settings/RequireAdmin.jsx';
import SettingsIndex from './pages/Settings/SettingsIndex.jsx';
import SettingsLayout from './pages/Settings/SettingsLayout.jsx';
import { ROUTES } from './config/routes.js';

export default function App() {
  return (
    <AuthProvider>
      {/* Montado UMA vez no App (e não em cada página), para os widgets
          não serem recarregados a cada troca de rota. */}
      <AccessibilityWidgets />

      <Routes>
        <Route path="/" element={<Navigate to={ROUTES.login} replace />} />
        <Route path={ROUTES.login} element={<Login />} />
        <Route path={ROUTES.createAccount} element={<CreateAccount />} />
        <Route path={ROUTES.recoverPassword} element={<RecoverPassword />} />

        {/* Páginas internas: exigem login e compartilham a mesma moldura (menus, coluna da direita). */}
        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path={ROUTES.home} element={<Home />} />
          <Route path={ROUTES.notices} element={<Notices />} />
          <Route path={ROUTES.notice} element={<Notice />} />
          <Route path={ROUTES.search} element={<Search />} />
          <Route path={ROUTES.notifications} element={<Notifications />} />
          <Route path={ROUTES.saved} element={<Saved />} />
          <Route path={ROUTES.profile} element={<Profile />} />
          <Route path={ROUTES.post} element={<PostPage />} />
          <Route path={ROUTES.profileOf} element={<Profile />} />

          {/* Configurações: lista de opções (todos) e subpáginas. Administração só para ADM. */}
          <Route path={ROUTES.settings} element={<SettingsLayout />}>
            <Route index element={<SettingsIndex />} />
            <Route path={ROUTES.settingsAccount} element={<AccountSettings />} />
            <Route path={ROUTES.settingsAppearance} element={<AppearanceSettings />} />
            <Route path={ROUTES.settingsAccessibility} element={<AccessibilitySettings />} />
            <Route path={ROUTES.settingsRule} element={<CommunityRule />} />

            <Route element={<RequireAdmin />}>
              <Route path={ROUTES.settingsAdminRule} element={<AdminCommunityRule />} />
              <Route path={ROUTES.settingsAdminAdmins} element={<AdminAdmins />} />
              <Route path={ROUTES.settingsAdminStudents} element={<AdminStudents />} />
              <Route path={ROUTES.settingsAdminPosts} element={<AdminPosts />} />
              <Route path={ROUTES.settingsAdminHistory} element={<AdminHistory />} />
            </Route>
          </Route>
        </Route>

        {/* Temporário: "Recuperar senha" e as demais páginas
            serão construídos nas próximas etapas. */}
        <Route path="*" element={<p style={{ padding: 24 }}>Página em construção.</p>} />
      </Routes>
    </AuthProvider>
  );
}
