import { rateLimit } from 'express-rate-limit';
import { AppError } from '../utils/AppError.js';

// Limites da recuperação de senha. A contagem fica na memória do servidor (reiniciar zera) e só
// conta respostas com erro (skipSuccessfulRequests). Valores iniciais, ajustáveis.
const WINDOW_MS = 15 * 60 * 1000;

const tooMany = (message) => (req, res, next) => next(new AppError(429, 'TOO_MANY_ATTEMPTS', message));

// Por IP: 10 verificações erradas a cada 15 minutos.
export const recoveryVerifyIpLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: tooMany('Muitas tentativas de verificação. Aguarde alguns minutos e tente novamente.'),
});

// Por E-MAIL digitado (exista ou não, para não revelar nada): 5 erros a cada 15 minutos.
// Barra quem tenta adivinhar o CPF de uma conta mesmo trocando de IP. Efeito colateral aceito:
// alguém pode gastar as tentativas de um e-mail alheio e atrasar a recuperação dele por alguns minutos.
export const recoveryVerifyEmailLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: false,
  legacyHeaders: false,
  keyGenerator: (req) => `email:${typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 250) : ''}`,
  handler: tooMany('Muitas tentativas para este e-mail. Aguarde alguns minutos e tente novamente.'),
});

// Redefinir exige o código, então adivinhar não funciona; o limite por IP é só uma segunda barreira.
export const recoveryResetLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 20,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: tooMany('Muitas tentativas. Aguarde alguns minutos e tente novamente.'),
});
