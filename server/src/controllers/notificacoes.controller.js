import * as service from '../services/notificacoes.service.js';
import { validateNotificationId, validateNotificationsQuery } from '../validators/notificacao.validator.js';

// Quem está logado: o middleware requireAuth guarda o estado da sessão em req.auth.
const viewerOf = (req) => ({ id: req.auth.user.id, tipo: req.auth.user.tipo_usuario });

// GET /api/notificacoes?aba=&antesDe=&limite=  -> { notificacoes, temMais, proximo }
export async function list(req, res) {
  res.json(await service.listNotifications(viewerOf(req), validateNotificationsQuery(req.query)));
}

// GET /api/notificacoes/resumo  -> { ultimoId }  (id da notificação mais recente visível, ou null)
export async function summary(req, res) {
  res.json(await service.notificationSummary(viewerOf(req)));
}

// DELETE /api/notificacoes/:id  -> { excluida: true }
export async function remove(req, res) {
  res.json(await service.deleteNotification(viewerOf(req), validateNotificationId(req.params.id)));
}

// DELETE /api/notificacoes  -> { excluidas: <quantas> }
export async function clear(req, res) {
  res.json(await service.clearNotifications(viewerOf(req)));
}
