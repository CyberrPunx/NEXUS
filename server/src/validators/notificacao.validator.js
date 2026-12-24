import { AppError } from '../utils/AppError.js';

export const NOTIFICATIONS = { abas: ['todas', 'interacoes', 'seguidores', 'avisos'], limiteDefault: 20, limiteMax: 50 };

const fail = (fields, message = 'Há campos com dados inválidos.') => {
  throw new AppError(400, 'VALIDATION_ERROR', message, fields);
};

function optionalPositiveInt(raw, key, fields) {
  if (raw === undefined || raw === '') return undefined;
  if (typeof raw !== 'string' || !/^\d{1,9}$/.test(raw) || Number(raw) < 1) {
    fields[key] = 'Informe um número inteiro maior que zero.';
    return undefined;
  }
  return Number(raw);
}

/** GET /api/notificacoes?aba=todas|interacoes|seguidores|avisos&antesDe=<id>&limite=20 */
export function validateNotificationsQuery(query) {
  const source = query ?? {};
  const fields = {};
  let aba = 'todas';
  if (source.aba !== undefined && source.aba !== '') {
    if (typeof source.aba === 'string' && NOTIFICATIONS.abas.includes(source.aba)) aba = source.aba;
    else fields.aba = 'Aba inválida.';
  }
  const antesDe = optionalPositiveInt(source.antesDe, 'antesDe', fields);
  const limiteRaw = optionalPositiveInt(source.limite, 'limite', fields);
  if (Object.keys(fields).length > 0) fail(fields);
  return { aba, antesDe, limite: Math.min(limiteRaw ?? NOTIFICATIONS.limiteDefault, NOTIFICATIONS.limiteMax) };
}

/** :id da URL. Inválido vira 404 (para quem chama, "essa notificação não existe"). */
export function validateNotificationId(raw) {
  if (typeof raw !== 'string' || !/^\d{1,9}$/.test(raw) || Number(raw) < 1) {
    throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notificação não encontrada.');
  }
  return Number(raw);
}
