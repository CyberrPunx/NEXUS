import { apiRequest } from './api.js';
import { ENDPOINTS } from '../config/endpoints.js';

/**
 * Sugestões de usuários para seguir: GET /api/usuarios/sugestoes
 *
 * - limite: quantos trazer (padrão 5).
 * - antesDe: id do último usuário já exibido (paginação estável: não repete nem pula
 *   ninguém, mesmo que a pessoa siga alguém no meio do caminho).
 *
 * Sucesso (200):
 *   { usuarios: [{ id, nome, sobrenome, username, imagem, tipo_usuario }], temMais: boolean }
 */
export function getSuggestions({ limite = 5, antesDe } = {}) {
  const params = new URLSearchParams({ limite: String(limite) });
  if (antesDe) params.set('antesDe', String(antesDe));
  return apiRequest(`${ENDPOINTS.users.suggestions}?${params.toString()}`);
}

/** Seguir: POST /api/usuarios/:id/seguir  ->  { seguindo: true } */
export function followUser(id) {
  return apiRequest(ENDPOINTS.users.follow(id), { method: 'POST' });
}

/** Deixar de seguir: DELETE /api/usuarios/:id/seguir  ->  { seguindo: false } */
export function unfollowUser(id) {
  return apiRequest(ENDPOINTS.users.follow(id), { method: 'DELETE' });
}

/** Mensagem de erro para mostrar na tela (mesmo formato do restante da API). */
export function parseUserError(error) {
  return error?.data?.error?.message ?? error?.message ?? 'Ocorreu um erro inesperado.';
}
