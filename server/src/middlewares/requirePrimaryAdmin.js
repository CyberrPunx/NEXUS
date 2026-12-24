import { getPrimaryAdminId } from '../services/administradores.service.js';
import { AppError } from '../utils/AppError.js';

// Barra quem não é o ADMINISTRADOR PRINCIPAL (o de menor id). Use depois de requireAuth + requireAdmin.
// Falha "fechada": sem sessão, sem administradores ou qualquer dúvida = 403.
export async function requirePrimaryAdmin(req, res, next) {
  const primaryId = await getPrimaryAdminId();
  if (primaryId === null || req.auth?.user?.id !== primaryId) {
    throw new AppError(403, 'PRIMARY_ADMIN_REQUIRED', 'Só o administrador principal pode fazer isto.');
  }
  next();
}
