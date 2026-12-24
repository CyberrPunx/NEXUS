import argon2 from 'argon2';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/AppError.js';
import { unauthenticatedError } from '../utils/access.js';
import { wrongPasswordError } from '../validators/conta.validator.js';
import { conflictError } from './alunos.service.js';

// O que devolvemos depois de uma troca (mesmo formato do usuário em /api/auth/me; nunca cpf/senha).
const PUBLIC_USER_SELECT = {
  idUSUARIO: true,
  nome: true,
  sobrenome: true,
  username: true,
  email: true,
  imagem: true,
  tipo_usuario: true,
};

const toPublicUser = (u) => ({
  id: u.idUSUARIO,
  nome: u.nome,
  sobrenome: u.sobrenome,
  username: u.username,
  email: u.email,
  imagem: u.imagem,
  tipo_usuario: u.tipo_usuario,
});

// Lê a conta de quem está logado (o id vem da sessão, NUNCA do corpo da requisição).
async function loadAccount(userId) {
  const usuario = await prisma.usuario.findUnique({
    where: { idUSUARIO: userId },
    select: { idUSUARIO: true, username: true, email: true, senha: true, tipo_usuario: true },
  });
  if (!usuario) throw unauthenticatedError();
  return usuario;
}

// Confere a senha atual com o hash Argon2 gravado.
async function assertCurrentPassword(usuario, senhaAtual) {
  const ok = await argon2.verify(usuario.senha, senhaAtual).catch(() => false);
  if (!ok) throw wrongPasswordError();
}

// P2002 = violação de índice único (corrida: outra pessoa pegou o valor no meio do caminho).
const isUniqueViolation = (error) => error?.code === 'P2002';

/** Troca o nome de usuário (não pede senha). Devolve o usuário atualizado. */
export async function changeUsername(userId, { username }) {
  const usuario = await loadAccount(userId);

  if (usuario.username === username) {
    throw new AppError(400, 'USERNAME_UNCHANGED', 'Este já é o seu nome de usuário.', {
      username: 'Este já é o seu nome de usuário.',
    });
  }
  const taken = await prisma.usuario.findUnique({ where: { username }, select: { idUSUARIO: true } });
  if (taken) throw conflictError({ usernameTaken: true });

  try {
    const updated = await prisma.usuario.update({
      where: { idUSUARIO: userId },
      data: { username },
      select: PUBLIC_USER_SELECT,
    });
    return toPublicUser(updated);
  } catch (error) {
    if (isUniqueViolation(error)) throw conflictError({ usernameTaken: true });
    throw error;
  }
}

/** Troca o e-mail (exige a senha atual). A senha é conferida ANTES de revelar se o e-mail existe. */
export async function changeEmail(userId, { email, senhaAtual }) {
  const usuario = await loadAccount(userId);
  await assertCurrentPassword(usuario, senhaAtual);

  if (usuario.email === email) {
    throw new AppError(400, 'EMAIL_UNCHANGED', 'Este já é o seu e-mail.', { email: 'Este já é o seu e-mail.' });
  }
  const taken = await prisma.usuario.findUnique({ where: { email }, select: { idUSUARIO: true } });
  if (taken) throw conflictError({ emailTaken: true });

  try {
    const updated = await prisma.usuario.update({
      where: { idUSUARIO: userId },
      data: { email },
      select: PUBLIC_USER_SELECT,
    });
    return toPublicUser(updated);
  } catch (error) {
    if (isUniqueViolation(error)) throw conflictError({ emailTaken: true });
    throw error;
  }
}

/** Troca a senha (exige a senha atual). Grava só o hash Argon2. */
export async function changePassword(userId, { senhaAtual, novaSenha }) {
  const usuario = await loadAccount(userId);
  await assertCurrentPassword(usuario, senhaAtual);

  if (senhaAtual === novaSenha) {
    throw new AppError(400, 'PASSWORD_UNCHANGED', 'A nova senha deve ser diferente da atual.', {
      novaSenha: 'A nova senha deve ser diferente da atual.',
    });
  }

  const senha = await argon2.hash(novaSenha);
  await prisma.usuario.update({ where: { idUSUARIO: userId }, data: { senha } });
}

/**
 * O aluno desativa a PRÓPRIA conta (exige a senha atual). Administrador não desativa a própria
 * conta (403). UPDATE condicional: dois pedidos juntos não dão erro nem duplicam nada.
 * Nada é apagado: seguidores, curtidas e salvos ficam guardados e voltam na reativação.
 */
export async function deactivateOwnAccount(userId, { senhaAtual }) {
  const usuario = await loadAccount(userId);
  if (usuario.tipo_usuario !== 'ALUNO') {
    throw new AppError(403, 'ADMIN_CANNOT_DEACTIVATE_SELF', 'Administradores não podem desativar a própria conta.');
  }
  await assertCurrentPassword(usuario, senhaAtual);

  await prisma.usuario.updateMany({
    where: { idUSUARIO: userId, status_conta: 'ATIVA' },
    data: { status_conta: 'DESATIVADA' },
  });
}
