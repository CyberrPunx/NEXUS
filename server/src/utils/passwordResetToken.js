import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';

// "Código de redefinição": o que o servidor entrega depois de confirmar e-mail + CPF e que a
// redefinição de senha exige. Propriedades:
//  - Curto: vale 10 minutos.
//  - De uso único: carrega uma "impressão" da senha atual; quando a senha muda, ele deixa de valer.
//  - NÃO serve como sessão: não é um JWT e é assinado com uma chave DERIVADA da chave de sessão
//    (rótulo próprio), então nunca é aceito por readSessionToken nem o contrário.
//  - Não carrega dados pessoais (só o id e a impressão).

export const RESET_TOKEN_SECONDS = 10 * 60;

const KEY = createHmac('sha256', env.jwtSecret).update('nexus:password-reset:v1').digest();

const sign = (body) => createHmac('sha256', KEY).update(body).digest('base64url');

// Impressão da senha atual (hash Argon2 gravado). Muda sempre que a senha muda.
export const passwordFingerprint = (passwordHash) =>
  createHmac('sha256', KEY).update(`pwd:${passwordHash}`).digest('base64url');

/** Cria o código para o usuário. `now` (ms) existe para os testes. */
export function createResetToken(userId, passwordHash, now = Date.now()) {
  const payload = { u: userId, p: passwordFingerprint(passwordHash), e: Math.floor(now / 1000) + RESET_TOKEN_SECONDS };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${body}.${sign(body)}`;
}

/** Devolve { userId, fingerprint } ou null (formato inválido, adulterado ou expirado). */
export function readResetToken(token, now = Date.now()) {
  if (typeof token !== 'string' || token.length === 0 || token.length > 500) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, signature] = parts;

  const expected = Buffer.from(sign(body));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;

  try {
    const { u, p, e } = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!Number.isSafeInteger(u) || u <= 0 || typeof p !== 'string' || !Number.isFinite(e)) return null;
    if (Math.floor(now / 1000) >= e) return null;
    return { userId: u, fingerprint: p };
  } catch {
    return null;
  }
}
