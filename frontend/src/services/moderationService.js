import { apiRequest } from './api.js';
import { ENDPOINTS } from '../config/endpoints.js';

// Administração > Histórico de moderação (o servidor só responde para administradores).
//
// Registro: { chave, tipo: 'ALUNO' | 'POSTAGEM', acao: 'SUSPENDER' | 'REATIVAR', data (ISO), justificativa,
//   por: { nome, sobrenome, username } | null,
//   alvo: ALUNO    -> { id, nome, sobrenome, username } | null
//         POSTAGEM -> { id, trecho: string | null, autor: { nome, sobrenome, username } | null } }

/**
 * GET /api/admin/moderacao?tipo=&acao=&pagina=
 * Sucesso (200): { registros, total, pagina, porPagina, totalPaginas }
 * Erros: 400 VALIDATION_ERROR (fields.tipo | acao | pagina), 403 FORBIDDEN.
 */
export function listModerationHistory({ tipo = '', acao = '', pagina = 1 } = {}) {
  const params = new URLSearchParams();
  if (tipo) params.set('tipo', tipo);
  if (acao) params.set('acao', acao);
  if (pagina > 1) params.set('pagina', String(pagina));
  const query = params.toString();
  return apiRequest(query ? `${ENDPOINTS.admin.moderationHistory}?${query}` : ENDPOINTS.admin.moderationHistory);
}

/** Traduz o erro do backend para a tela: { message, code, fieldErrors }. */
export function parseModerationError(error) {
  const fieldErrors = error?.data?.error?.fields ?? {};
  return {
    message: fieldErrors.pagina ?? error?.data?.error?.message ?? error?.message ?? 'Ocorreu um erro inesperado.',
    code: error?.data?.error?.code ?? error?.code ?? null,
    fieldErrors,
  };
}
