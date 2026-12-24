import { apiRequest } from './api.js';
import { ENDPOINTS } from '../config/endpoints.js';

/**
 * GET /api/perfil/:username
 * Sucesso (200): { perfil: { id, nome, sobrenome, username, imagem, tipo_usuario, sobreMim, formacao,
 *   contato: { email, telefone, links: [{ id, titulo, url }] },
 *   totais: { seguidores, seguindo, postagens }, ehEu, podeSeguir, euSigo } }
 * Erros: 404 USER_NOT_FOUND (não existe, ou aluno suspenso para quem não é administrador).
 */
export function getProfile(username) {
  return apiRequest(ENDPOINTS.profile.byUsername(username));
}

/** GET /api/perfil/:username/seguidores?pagina=1  ->  { usuarios: [{ ..., euSigo, ehEu }], pagina, temMais } */
export function listFollowers(username, { pagina = 1 } = {}) {
  return apiRequest(`${ENDPOINTS.profile.followers(username)}?pagina=${pagina}`);
}

/** GET /api/perfil/:username/seguindo?pagina=1  ->  { usuarios: [{ ..., euSigo, ehEu }], pagina, temMais } */
export function listFollowing(username, { pagina = 1 } = {}) {
  return apiRequest(`${ENDPOINTS.profile.following(username)}?pagina=${pagina}`);
}

/**
 * PATCH /api/perfil. Só o que for enviado é alterado:
 *   { nome?, sobrenome?, sobreMim?, formacao?, contato?: { email?, telefone?, links?: [{ titulo, url }] } }
 * Sucesso (200): { perfil }. Erros: 400 VALIDATION_ERROR (fields: nome, sobrenome, sobreMim, formacao,
 * email, telefone, links, "links.0.titulo", "links.0.url").
 */
export function updateProfile(body) {
  return apiRequest(ENDPOINTS.profile.me, { method: 'PATCH', body });
}

/** PUT /api/perfil/foto (multipart, campo "imagem")  ->  { imagem } | 400 (fields.imagem) */
export function uploadPhoto(file) {
  const body = new FormData();
  body.append('imagem', file);
  return apiRequest(ENDPOINTS.profile.photo, { method: 'PUT', body });
}

/** DELETE /api/perfil/foto  ->  { imagem: null } */
export function removePhoto() {
  return apiRequest(ENDPOINTS.profile.photo, { method: 'DELETE' });
}

/** Mensagem, código, status e erros por campo de um erro da API (mesmo formato das demais telas). */
export function parseProfileError(error) {
  return {
    message: error?.data?.error?.message ?? error?.message ?? 'Ocorreu um erro inesperado.',
    code: error?.data?.error?.code ?? error?.code ?? null,
    status: error?.status ?? 0,
    fieldErrors: error?.data?.error?.fields ?? {},
  };
}
