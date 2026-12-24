import jwt from 'jsonwebtoken';
import { env, isProduction } from '../config/env.js';

// Sessão = um token assinado dentro de um cookie httpOnly.
// O token guarda SÓ o id do usuário. Perfil (ADM/ALUNO), status e aceite da regra
// NUNCA ficam no token: o servidor os lê do banco a cada requisição,
// então suspender um aluno ou publicar uma regra nova vale imediatamente.

export const SESSION_COOKIE = 'nexus_session';

const SESSION_SECONDS = env.sessionHours * 60 * 60;

// httpOnly: o JavaScript da página (inclusive widgets de terceiros) não lê o cookie.
// sameSite 'lax': o navegador não envia o cookie em requisições vindas de outros sites.
//   (localhost:5173 e localhost:3000 são o MESMO "site", então funciona em desenvolvimento.)
// secure: só HTTPS em produção.
const baseCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax',
  path: '/',
};

// Cria o token da sessão para o usuário.
export function createSessionToken(userId) {
  return jwt.sign({}, env.jwtSecret, {
    algorithm: 'HS256',
    subject: String(userId),
    expiresIn: SESSION_SECONDS,
  });
}

// Confere o token. Devolve o id do usuário, ou null se for inválido, adulterado ou expirado.
export function readSessionToken(token) {
  if (typeof token !== 'string' || token.length === 0) return null;

  try {
    // algorithms fixo: recusa tokens "sem assinatura" (alg: none) e outros algoritmos.
    const payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
    const userId = Number(payload.sub);
    return Number.isInteger(userId) && userId > 0 ? userId : null;
  } catch {
    return null;
  }
}

export function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE, token, { ...baseCookieOptions, maxAge: SESSION_SECONDS * 1000 });
}

export function clearSessionCookie(res) {
  // Para apagar, as opções precisam ser as mesmas usadas ao criar (menos o maxAge).
  res.clearCookie(SESSION_COOKIE, baseCookieOptions);
}