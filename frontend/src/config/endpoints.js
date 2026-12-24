// Endpoints do backend em um só lugar.
export const ENDPOINTS = {
  auth: {
    login: '/api/auth/login',
    logout: '/api/auth/logout',
    me: '/api/auth/me',
    reactivate: '/api/auth/reativar', // POST { email, senha }: aluno com conta desativada reativa e já entra
  },
  students: {
    register: '/api/alunos',
  },
  communityRule: {
    accept: '/api/regra-comunidade/aceite',
    current: '/api/regra-comunidade/atual', // GET: regra vigente (e quando o aluno aceitou)
  },
  users: {
    suggestions: '/api/usuarios/sugestoes',
    follow: (id) => `/api/usuarios/${id}/seguir`, // POST = seguir, DELETE = deixar de seguir
  },
  // Busca de perfis (GET: q, pagina)
  search: {
    users: '/api/busca/usuarios',
  },
  // Postagens (o servidor confere login e permissões em toda chamada)
  posts: {
    list: '/api/postagens', // GET: feed (aba, autor, antesDe, limite); POST: nova postagem (multipart)
    detail: (id) => `/api/postagens/${id}`, // GET: uma postagem
    comments: (id) => `/api/postagens/${id}/comentarios`, // GET: lista (antesDe, limite); POST: comentar
    likes: (id) => `/api/postagens/${id}/curtidas`, // GET: quem curtiu (pagina)
    comment: (postId, commentId) => `/api/postagens/${postId}/comentarios/${commentId}`, // DELETE: excluir (só o autor)
    like: (id) => `/api/postagens/${id}/curtir`, // POST = curtir, DELETE = descurtir
    save: (id) => `/api/postagens/${id}/salvar`, // POST = salvar, DELETE = remover dos salvos
  },
  // Mural de Avisos (qualquer pessoa logada lê; só administrador publica; só o autor exclui)
  notices: {
    list: '/api/avisos', // GET: mural (antesDe, limite); POST: novo aviso (multipart)
    detail: (id) => `/api/avisos/${id}`, // GET: um aviso; DELETE: excluir (só o administrador que publicou)
  },
  // Recuperação de senha (rotas públicas: a pessoa ainda não consegue entrar)
  passwordRecovery: {
    verify: '/api/recuperar-senha/verificar', // POST { email, cpf } -> { token, expiraEmSegundos }
    reset: '/api/recuperar-senha/redefinir', // POST { token, senha } -> { redefinida: true }
  },
  // Notificações (cada pessoa só vê e apaga as próprias)
  notifications: {
    list: '/api/notificacoes', // GET: lista (aba, antesDe, limite); DELETE: limpar tudo
    summary: '/api/notificacoes/resumo', // GET: { ultimoId } (para o sino do menu)
    detail: (id) => `/api/notificacoes/${id}`, // DELETE: excluir uma
  },
  // Perfil (o servidor confere login em toda chamada; editar vale só para quem está logado)
  profile: {
    me: '/api/perfil', // PATCH: editar nome, sobrenome, sobre mim, formação e contato
    photo: '/api/perfil/foto', // PUT (multipart "imagem"): trocar a foto; DELETE: remover
    byUsername: (username) => `/api/perfil/${encodeURIComponent(username)}`, // GET: perfil
    followers: (username) => `/api/perfil/${encodeURIComponent(username)}/seguidores`, // GET: lista (pagina)
    following: (username) => `/api/perfil/${encodeURIComponent(username)}/seguindo`, // GET: lista (pagina)
  },
  // Conta de quem está logado (PATCH)
  account: {
    username: '/api/conta/username',
    email: '/api/conta/email',
    password: '/api/conta/senha',
    deactivate: '/api/conta/desativar', // POST { senhaAtual }: o aluno desativa a PRÓPRIA conta (204)
  },
  // Rotas de administração (o servidor só responde para administradores)
  admin: {
    communityRule: '/api/admin/regra-comunidade', // GET: painel; POST: publicar nova versão
    administrators: '/api/admin/administradores', // GET: lista; POST: cadastrar administrador
    deactivateAdministrator: (id) => `/api/admin/administradores/${id}/desativar`, // POST (só o administrador principal)
    reactivateAdministrator: (id) => `/api/admin/administradores/${id}/reativar`, // POST (só o administrador principal)
    students: '/api/admin/alunos', // GET: lista (busca, status, página)
    suspendStudent: (id) => `/api/admin/alunos/${id}/suspender`, // POST { justificativa }
    reactivateStudent: (id) => `/api/admin/alunos/${id}/reativar`, // POST { justificativa }
    moderationHistory: '/api/admin/moderacao', // GET: histórico (tipo, ação, página)
    suspendedPosts: '/api/admin/postagens', // GET: postagens suspensas (página)
    suspendPost: (id) => `/api/admin/postagens/${id}/suspender`, // POST { justificativa }
    reactivatePost: (id) => `/api/admin/postagens/${id}/reativar`, // POST { justificativa }
  },
};
