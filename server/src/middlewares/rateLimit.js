import { rateLimit } from 'express-rate-limit';
import { AppError } from '../utils/AppError.js';

// Limite de tentativas de login por IP: 10 FALHAS a cada 15 minutos.
// (valores iniciais, ajustáveis). Logins bem-sucedidos não contam.
// A contagem fica na memória do servidor: reiniciar o servidor zera.
// Atrás de proxy (produção), será preciso configurar "trust proxy" para ler o IP real.
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res, next) =>
    next(
      new AppError(
        429,
        'TOO_MANY_ATTEMPTS',
        'Muitas tentativas de login. Aguarde alguns minutos e tente novamente.',
      ),
    ),
});
// Limite de tentativas de "senha atual" ao trocar e-mail ou senha: 10 FALHAS a cada 15 minutos
// POR USUÁRIO (e não por IP), para impedir que alguém numa sessão deixada aberta teste senhas.
// As duas rotas dividem o mesmo contador. Trocas bem-sucedidas não contam.
// Usar depois de requireAuth (precisa de req.auth). A contagem fica na memória do servidor.
export const accountPasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `conta:${req.auth.user.id}`,
  handler: (req, res, next) =>
    next(
      new AppError(
        429,
        'TOO_MANY_ATTEMPTS',
        'Muitas tentativas. Aguarde alguns minutos e tente novamente.',
      ),
    ),
});
