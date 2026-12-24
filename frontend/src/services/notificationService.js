import { apiRequest } from './api.js';
import { ENDPOINTS } from '../config/endpoints.js';

// Notificações (o servidor só mostra e apaga as da própria pessoa).
//
// Notificação: { id, tipo, criadaEm (ISO), ator: { id, nome, sobrenome, username, imagem, tipo_usuario },
//   contexto (título ou trecho da postagem/aviso; null em "novo seguidor"), postagemId, avisoId, euSigo }
// tipo: CURTIDA_POST | COMENTARIO_POST | NOVO_SEGUIDOR | AVISO_POST | POST_USUARIO_SEGUIDO

/**
 * GET /api/notificacoes?aba=&antesDe=&limite=   (mais nova primeiro)
 * aba: todas | interacoes | seguidores | avisos. antesDe: id da última notificação exibida.
 * Sucesso (200): { notificacoes, temMais, proximo }
 */
export function listNotifications({ aba = 'todas', antesDe, limite = 20 } = {}) {
  const params = new URLSearchParams({ aba, limite: String(limite) });
  if (antesDe) params.set('antesDe', String(antesDe));
  return apiRequest(`${ENDPOINTS.notifications.list}?${params.toString()}`);
}

/** GET /api/notificacoes/resumo -> { ultimoId } (id da notificação mais recente visível, ou null) */
export function getNotificationSummary() {
  return apiRequest(ENDPOINTS.notifications.summary);
}

/** DELETE /api/notificacoes/:id -> { excluida: true } | 404 NOTIFICATION_NOT_FOUND (já não existe) */
export function deleteNotification(id) {
  return apiRequest(ENDPOINTS.notifications.detail(id), { method: 'DELETE' });
}

/** DELETE /api/notificacoes -> { excluidas: n } (todas as da pessoa, de todas as abas) */
export function clearNotifications() {
  return apiRequest(ENDPOINTS.notifications.list, { method: 'DELETE' });
}

export function parseNotificationError(error) {
  return {
    message: error?.data?.error?.message ?? error?.message ?? 'Ocorreu um erro inesperado.',
    code: error?.data?.error?.code ?? error?.code ?? null,
  };
}
