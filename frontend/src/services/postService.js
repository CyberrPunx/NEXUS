import { apiRequest } from './api.js';
import { ENDPOINTS } from '../config/endpoints.js';

// Postagens (o servidor confere login e permissões em toda chamada).
//
// Postagem: { id, titulo, conteudo, imagem, criadaEm (ISO), status,
//   autor: { id, nome, sobrenome, username, imagem, tipo_usuario },
//   totalCurtidas, totalComentarios, curtiu, salvou, seguindoAutor, ehAutor,
//   podeExcluir, podeSuspender }
// Comentário: { id, comentario, criadoEm, autor, ehAutor, podeExcluir, seguindoAutor }
// `imagem` vem como "posts/<arquivo>"; a URL é montada com imageUrl() (utils/imageUrl.js).

/**
 * GET /api/postagens?aba=&autor=&antesDe=&limite=
 * - aba: 'recentes' (todas), 'seguindo' (só de quem a pessoa segue) ou 'salvos' (as que a pessoa salvou;
 *   mais nova primeiro: a tabela de salvos não guarda a data em que se salvou).
 * - antesDe: id da última postagem já exibida (paginação por cursor: não repete nem pula).
 * Sucesso (200): { postagens, temMais }
 */
export function listPosts({ aba = 'recentes', autor, antesDe, limite = 10 } = {}) {
  const params = new URLSearchParams({ aba, limite: String(limite) });
  if (autor) params.set('autor', autor);
  if (antesDe) params.set('antesDe', String(antesDe));
  return apiRequest(`${ENDPOINTS.posts.list}?${params.toString()}`);
}

/**
 * POST /api/postagens   (multipart/form-data)
 * Precisa de texto OU imagem; o título sozinho não publica.
 * Sucesso (201): { postagem }
 * Erros: 400 VALIDATION_ERROR (fields.conteudo | titulo | imagem), 401/403 (sessão).
 */
export function createPost({ titulo, conteudo, imagem }) {
  const body = new FormData();
  if (titulo) body.append('titulo', titulo);
  if (conteudo) body.append('conteudo', conteudo);
  if (imagem) body.append('imagem', imagem);
  return apiRequest(ENDPOINTS.posts.list, { method: 'POST', body });
}

/** POST /api/postagens/:id/curtir -> { curtiu: true, totalCurtidas } */
export function likePost(id) {
  return apiRequest(ENDPOINTS.posts.like(id), { method: 'POST' });
}

/** DELETE /api/postagens/:id/curtir -> { curtiu: false, totalCurtidas } */
export function unlikePost(id) {
  return apiRequest(ENDPOINTS.posts.like(id), { method: 'DELETE' });
}

/** POST /api/postagens/:id/salvar -> { salvou: true } */
export function savePost(id) {
  return apiRequest(ENDPOINTS.posts.save(id), { method: 'POST' });
}

/** DELETE /api/postagens/:id/salvar -> { salvou: false } */
export function unsavePost(id) {
  return apiRequest(ENDPOINTS.posts.save(id), { method: 'DELETE' });
}

/**
 * GET /api/postagens/:id  ->  { postagem }
 * Erros: 404 POST_NOT_FOUND (não existe, foi excluída, ou está suspensa e quem pede é aluno).
 */
export function getPost(id) {
  return apiRequest(ENDPOINTS.posts.detail(id));
}

/**
 * GET /api/postagens/:id/comentarios?antesDe=&limite=   (mais recentes primeiro)
 * Sucesso: { comentarios: [{ id, comentario, criadoEm, autor }], temMais, total }
 * antesDe: id do último comentário já exibido (paginação por cursor).
 */
export function listComments(id, { antesDe, limite = 20 } = {}) {
  const params = new URLSearchParams({ limite: String(limite) });
  if (antesDe) params.set('antesDe', String(antesDe));
  return apiRequest(`${ENDPOINTS.posts.comments(id)}?${params.toString()}`);
}

/**
 * POST /api/postagens/:id/comentarios  { comentario }  (até 300 caracteres)
 * Sucesso (201): { comentario, totalComentarios }
 */
export function createComment(id, comentario) {
  return apiRequest(ENDPOINTS.posts.comments(id), { method: 'POST', body: { comentario } });
}

/**
 * GET /api/postagens/:id/curtidas?pagina=1
 * Sucesso: { usuarios: [{ id, nome, sobrenome, username, imagem, tipo_usuario, seguindo, eu }],
 *            total, pagina, porPagina, totalPaginas }
 */
export function listLikes(id, { pagina = 1 } = {}) {
  return apiRequest(`${ENDPOINTS.posts.likes(id)}?pagina=${pagina}`);
}

/**
 * DELETE /api/postagens/:id   (só o autor; exclusão definitiva)
 * Sucesso: { excluida: true }. Erros: 403 NOT_POST_AUTHOR, 404 POST_NOT_FOUND,
 * 409 POST_SUSPENDED / POST_CHANGED.
 */
export function deletePost(id) {
  return apiRequest(ENDPOINTS.posts.detail(id), { method: 'DELETE' });
}

/**
 * POST /api/admin/postagens/:id/suspender  { justificativa }   (só administrador)
 * Sucesso: { postagem: { id, status } }. Erros: 400 (fields.justificativa), 404 POST_NOT_FOUND,
 * 400 CANNOT_SUSPEND_OWN_POST, 409 POST_ALREADY_SUSPENDED.
 */
export function suspendPost(id, justificativa) {
  return apiRequest(ENDPOINTS.admin.suspendPost(id), { method: 'POST', body: { justificativa } });
}

/**
 * POST /api/admin/postagens/:id/reativar  { justificativa }   (só administrador)
 * Sucesso: { postagem: { id, status: 'DISPONIVEL' } }. Erros: 400 (fields.justificativa),
 * 404 POST_NOT_FOUND, 409 POST_NOT_SUSPENDED (já reativada por outro administrador).
 */
export function reactivatePost(id, justificativa) {
  return apiRequest(ENDPOINTS.admin.reactivatePost(id), { method: 'POST', body: { justificativa } });
}

/**
 * GET /api/admin/postagens?pagina=   (só administrador; só postagens SUSPENSAS, as mais novas primeiro)
 * Sucesso: { postagens, total, pagina, porPagina, totalPaginas }
 * Item: { id, titulo, conteudo, imagem, criadaEm, autor: { id, nome, sobrenome, username, imagem, tipo_usuario } | null,
 *         suspensao: { data, justificativa, por: { nome, sobrenome, username } | null } | null }
 * Erros: 400 VALIDATION_ERROR (fields.pagina), 403 FORBIDDEN.
 */
export function listSuspendedPosts({ pagina = 1 } = {}) {
  const query = pagina > 1 ? `?pagina=${pagina}` : '';
  return apiRequest(`${ENDPOINTS.admin.suspendedPosts}${query}`);
}

/**
 * DELETE /api/postagens/:id/comentarios/:comentarioId   (só o autor do comentário)
 * Sucesso: { excluido: true, totalComentarios }. Erros: 403 NOT_COMMENT_AUTHOR,
 * 404 POST_NOT_FOUND / COMMENT_NOT_FOUND.
 */
export function deleteComment(postId, commentId) {
  return apiRequest(ENDPOINTS.posts.comment(postId, commentId), { method: 'DELETE' });
}

/** Traduz o erro do backend para a tela: { message, code, fieldErrors }. */
export function parsePostError(error) {
  return {
    message: error?.data?.error?.message ?? error?.message ?? 'Ocorreu um erro inesperado.',
    code: error?.data?.error?.code ?? error?.code ?? null,
    fieldErrors: error?.data?.error?.fields ?? {},
  };
}
