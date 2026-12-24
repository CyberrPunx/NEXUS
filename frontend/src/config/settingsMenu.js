import { Accessibility, Ban, FileText, History, Lock, Palette, ShieldCheck, Users } from 'lucide-react';
import { ROUTES } from './routes.js';

// Menu de Configurações em um só lugar: grupos, opções, rótulos e ícones.
//
// - adminOnly: o grupo só aparece para administradores. ATENÇÃO: isto é só conforto visual;
//   a proteção de verdade está no servidor (requireAdmin) e em <RequireAdmin /> nas rotas.
// - soon: a opção já aparece no menu, mas a tela ainda será construída ("Em breve").
//
// O botão "Sair" não fica aqui porque é uma ação, não uma página (veja SettingsMenu.jsx).
export const SETTINGS_GROUPS = [
  {
    key: 'account',
    title: 'Sua conta',
    items: [
      {
        key: 'account',
        to: ROUTES.settingsAccount,
        label: 'Conta e segurança',
        description: 'E-mail, nome de usuário e senha',
        icon: Lock,
      },
    ],
  },
  {
    key: 'preferences',
    title: 'Preferências',
    items: [
      {
        key: 'appearance',
        to: ROUTES.settingsAppearance,
        label: 'Aparência',
        description: 'Tema claro ou escuro',
        icon: Palette,
      },
      {
        key: 'accessibility',
        to: ROUTES.settingsAccessibility,
        label: 'Acessibilidade',
        description: 'Posição dos botões de acessibilidade',
        icon: Accessibility,
      },
    ],
  },
  {
    key: 'community',
    title: 'Comunidade',
    items: [
      {
        key: 'community-rule',
        to: ROUTES.settingsRule,
        label: 'Regra da Comunidade',
        description: 'Leia a regra em vigor',
        icon: FileText,
      },
    ],
  },
  {
    key: 'admin',
    title: 'Administração',
    adminOnly: true,
    items: [
      {
        key: 'admin-rule',
        to: ROUTES.settingsAdminRule,
        label: 'Regra da Comunidade',
        description: 'Publicar nova versão e ver o histórico',
        icon: FileText,
      },
      {
        key: 'admin-admins',
        to: ROUTES.settingsAdminAdmins,
        label: 'Administradores',
        description: 'Consultar e cadastrar administradores',
        icon: ShieldCheck,
      },
      {
        key: 'admin-students',
        to: ROUTES.settingsAdminStudents,
        label: 'Alunos',
        description: 'Buscar, suspender e reativar alunos',
        icon: Users,
      },
      {
        key: 'admin-posts',
        to: ROUTES.settingsAdminPosts,
        label: 'Postagens suspensas',
        description: 'Revisar e reativar postagens',
        icon: Ban,
      },
      {
        key: 'admin-history',
        to: ROUTES.settingsAdminHistory,
        label: 'Histórico de moderação',
        description: 'Quem fez o quê, quando e por quê',
        icon: History,
      },
    ],
  },
];
