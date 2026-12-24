import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/AppError.js';
import {
  RESET_TOKEN_SECONDS,
  createResetToken,
  passwordFingerprint,
  readResetToken,
} from '../utils/passwordResetToken.js';

// Hash "de mentira" para quando o e-mail não existe: a verificação leva o mesmo tempo e a
// resposta é idêntica, então não dá para descobrir quais e-mails têm conta.
const DUMMY_HASH = await argon2.hash(randomBytes(16).toString('hex'));

// Uma única mensagem para "e-mail sem conta" e "CPF não confere".
const verificationFailed = () =>
  new AppError(400, 'RECOVERY_VERIFICATION_FAILED', 'Não foi possível confirmar os dados. Verifique o e-mail e o CPF e tente novamente.');

const tokenInvalid = () =>
  new AppError(400, 'RESET_TOKEN_INVALID', 'A verificação expirou ou já foi usada. Confirme seus dados novamente.');

/**
 * Etapa 1. Recebe dados JÁ VALIDADOS ({ email minúsculo, cpf só dígitos }).
 * O CPF está gravado como hash Argon2 (com salt), então não dá para buscar por ele:
 * acha-se a conta pelo e-mail e confere-se o CPF com argon2.verify.
 * Sucesso: { token, expiraEmSegundos } (código de uso único; veja utils/passwordResetToken.js).
 */
export async function verifyIdentity({ email, cpf }) {
  const usuario = await prisma.usuario.findUnique({
    where: { email },
    select: { idUSUARIO: true, cpf: true, senha: true },
  });

  const cpfOk = await argon2.verify(usuario?.cpf ?? DUMMY_HASH, cpf).catch(() => false);
  if (!usuario || !cpfOk) throw verificationFailed();

  return { token: createResetToken(usuario.idUSUARIO, usuario.senha), expiraEmSegundos: RESET_TOKEN_SECONDS };
}

/**
 * Etapa 2. Recebe { token, senha } JÁ VALIDADOS (senha no tamanho certo).
 * - O código precisa ser válido, não expirado e ainda "casar" com a senha atual (uso único).
 * - A troca é condicionada à senha atual que lemos: se alguém trocou no meio, nada é gravado.
 * - Não encerra outras sessões (mesma decisão da troca de senha em Configurações).
 * Quem decide o usuário é o CÓDIGO, nunca o corpo da requisição.
 */
export async function resetPassword({ token, senha }) {
  const claims = readResetToken(token);
  if (!claims) throw tokenInvalid();

  const usuario = await prisma.usuario.findUnique({
    where: { idUSUARIO: claims.userId },
    select: { idUSUARIO: true, senha: true },
  });
  if (!usuario || passwordFingerprint(usuario.senha) !== claims.fingerprint) throw tokenInvalid();

  const novoHash = await argon2.hash(senha);
  const { count } = await prisma.usuario.updateMany({
    where: { idUSUARIO: usuario.idUSUARIO, senha: usuario.senha },
    data: { senha: novoHash },
  });
  if (count === 0) throw tokenInvalid();

  return { redefinida: true };
}
