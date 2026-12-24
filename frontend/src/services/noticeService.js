import { apiRequest } from './api.js';
import { ENDPOINTS } from '../config/endpoints.js';

// Mural de Avisos (o servidor confere login e permissões em toda chamada).
//
// Aviso: { id, titulo, conteudo, imagem, criadoEm (ISO),
//   autor: { id, nome, sobrenome, username, imagem, tipo_usuario },
//   ehAutor, podeExcluir }
// Avisos não têm curtidas, comentários nem "salvar".
// `imagem` vem como "avisos/<arquivo>"; a URL é montada com imageUrl() (utils/imageUrl.js).

/**
 * GET /api/avisos?antesDe=&limite=   (mais novo primeiro)
 * antesDe: id do último aviso já exibido (paginação por cursor: não repete nem pula).
 * Sucesso (200): { avisos, temMais }
 */
export function listNotices({ antesDe, limite = 10 } = {}) {
  const params = new URLSearchParams({ limite: String(limite) });
  if (antesDe) params.set('antesDe', String(antesDe));
  return apiRequest(`${ENDPOINTS.notices.list}?${params.toString()}`);
}

/**
 * POST /api/avisos   (multipart/form-data)   [só administrador]
 * Precisa de texto OU imagem; o título sozinho não publica.
 * Sucesso (201): { aviso }
 * Erros: 400 VALIDATION_ERROR (fields.conteudo | titulo | imagem), 403 FORBIDDEN (não é administrador).
 */
export function createNotice({ titulo, conteudo, imagem }) {
  const body = new FormData();
  if (titulo) body.append('titulo', titulo);
  if (conteudo) body.append('conteudo', conteudo);
  if (imagem) body.append('imagem', imagem);
  return apiRequest(ENDPOINTS.notices.list, { method: 'POST', body });
}

/** GET /api/avisos/:id -> { aviso } | 404 NOTICE_NOT_FOUND */
export function getNotice(id) {
  return apiRequest(ENDPOINTS.notices.detail(id));
}

/** DELETE /api/avisos/:id -> { excluido: true } | 403 NOT_NOTICE_AUTHOR | 404 NOTICE_NOT_FOUND */
export function deleteNotice(id) {
  return apiRequest(ENDPOINTS.notices.detail(id), { method: 'DELETE' });
}

/** Mensagem, código e erros por campo de um erro da API (mesmo formato das postagens). */
export function parseNoticeError(error) {
  return {
    message: error?.data?.error?.message ?? error?.message ?? 'Ocorreu um erro inesperado.',
    code: error?.data?.error?.code ?? error?.code ?? null,
    fieldErrors: error?.data?.error?.fields ?? {},
  };
}
