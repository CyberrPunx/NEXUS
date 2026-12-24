import { AppError } from '../utils/AppError.js';

// Barra quem não é administrador. É AQUI (no servidor) que a área de Administração é protegida:
// esconder o menu no frontend é só conforto, quem digitar o endereço na mão também é barrado.
//
// Use SEMPRE depois de requireAuth, que é quem confere a sessão no banco e preenche req.auth.
// Se req.auth não existir (alguém esqueceu o requireAuth), o acesso é negado: falha "fechada".
export function requireAdmin(req, res, next) {
  if (req.auth?.user?.tipo_usuario !== 'ADM') {
    throw new AppError(403, 'FORBIDDEN', 'Você não tem permissão para acessar esta área.');
  }
  next();
}
