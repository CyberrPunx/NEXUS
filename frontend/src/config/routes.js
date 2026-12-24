// Rotas do frontend em um só lugar.
export const ROUTES = {
  // Públicas
  login: '/login',
  createAccount: '/criar-conta',
  recoverPassword: '/recuperar-senha',

  // Internas (exigem login)
  home: '/inicio',
  notices: '/avisos', // Mural de Avisos
  notice: '/aviso/:id', // página de um aviso (padrão da rota; para montar o link use noticePath)
  search: '/buscar',
  notifications: '/notificacoes',
  saved: '/salvos',
  profile: '/perfil', // o MEU perfil (o de outra pessoa é /perfil/:username)
  settings: '/configuracoes',
  post: '/postagem/:id', // página de uma postagem (padrão da rota; para montar o link use postPath)
  profileOf: '/perfil/:username', // perfil de outra pessoa; para montar o link use profilePath

  // Configurações (todos os usuários)
  settingsAccount: '/configuracoes/conta',
  settingsAppearance: '/configuracoes/aparencia',
  settingsAccessibility: '/configuracoes/acessibilidade',
  settingsRule: '/configuracoes/regra-comunidade',

  // Configurações > Administração (só administradores)
  settingsAdminRule: '/configuracoes/administracao/regra-comunidade',
  settingsAdminAdmins: '/configuracoes/administracao/administradores',
  settingsAdminStudents: '/configuracoes/administracao/alunos',
  settingsAdminPosts: '/configuracoes/administracao/postagens-suspensas',
  settingsAdminHistory: '/configuracoes/administracao/historico',
};

// Endereço de uma postagem. Ex.: postPath(12) -> '/postagem/12'
export const postPath = (id) => `/postagem/${id}`;

// Endereço de um aviso. Ex.: noticePath(3) -> '/aviso/3'
export const noticePath = (id) => `/aviso/${id}`;

// Endereço do perfil de uma pessoa. Ex.: profilePath('maria') -> '/perfil/maria'
export const profilePath = (username) => `/perfil/${encodeURIComponent(username)}`;

// Para onde ir após o login, de acordo com tipo_usuario (ENUM do banco).
export const HOME_BY_ROLE = {
  ALUNO: ROUTES.home,
  ADM: ROUTES.home,
};
