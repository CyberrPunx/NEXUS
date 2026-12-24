import argon2 from 'argon2';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/AppError.js';
import { conflictError, findConflicts, hasConflict } from './alunos.service.js';
import { cpfFingerprint } from '../utils/cpfFingerprint.js';

// Só o que pode ir para o frontend (nunca cpf, senha nem os hashes).
const PUBLIC_USER_SELECT = {
  idUSUARIO: true,
  nome: true,
  sobrenome: true,
  username: true,
  email: true,
  imagem: true,
  status_conta: true,
};

// Administrador desativado: a foto deixa de ser exibida (o frontend mostra o ícone padrão).
const toPublicAdmin = (usuario) => ({
  id: usuario.idUSUARIO,
  nome: usuario.nome,
  sobrenome: usuario.sobrenome,
  username: usuario.username,
  email: usuario.email,
  imagem: usuario.status_conta === 'DESATIVADA' ? null : usuario.imagem,
  desativada: usuario.status_conta === 'DESATIVADA',
});

// Teto de segurança: a lista de administradores é pequena.
const LIST_LIMIT = 200;

/**
 * Id do administrador principal: o que tem `nivel = 'PRINCIPAL'` na tabela ADM (criado por
 * `npm run admin:create`). O banco garante que existe no máximo um. Se não houver nenhum,
 * devolve null e ninguém tem poder de principal (falha "fechada").
 */
export async function getPrimaryAdminId() {
  const first = await prisma.adm.findFirst({
    where: { nivel: 'PRINCIPAL' },
    select: { USUARIO_idUSUARIO: true },
  });
  return first?.USUARIO_idUSUARIO ?? null;
}

/**
 * Lista os administradores, em ordem alfabética (nome e depois sobrenome).
 * Cada item traz `principal` (é o administrador principal) e `desativada`.
 */
export async function listAdmins() {
  const rows = await prisma.adm.findMany({
    orderBy: [{ usuario: { nome: 'asc' } }, { usuario: { sobrenome: 'asc' } }],
    take: LIST_LIMIT,
    select: { usuario: { select: PUBLIC_USER_SELECT } },
  });
  const primaryId = await getPrimaryAdminId();
  return rows.map((row) => ({ ...toPublicAdmin(row.usuario), principal: row.usuario.idUSUARIO === primaryId }));
}

/**
 * Desativa (desativar = true) ou reativa um administrador. Quem chama já foi barrado por
 * requirePrimaryAdmin; aqui valem as regras do ALVO:
 *  - tem de ser um administrador existente (404);
 *  - não pode ser o administrador principal (403): ele nunca é desativado;
 * Repetir o pedido não dá erro: o resultado é o mesmo (UPDATE condicional).
 */
export async function setAdminDeactivated(targetId, desativar) {
  const alvo = await prisma.adm.findUnique({
    where: { USUARIO_idUSUARIO: targetId },
    select: { USUARIO_idUSUARIO: true },
  });
  if (!alvo) throw new AppError(404, 'ADMIN_NOT_FOUND', 'Administrador não encontrado.');

  if (targetId === (await getPrimaryAdminId())) {
    throw new AppError(403, 'PRIMARY_ADMIN_PROTECTED', 'O administrador principal não pode ser desativado.');
  }

  await prisma.usuario.updateMany({
    where: { idUSUARIO: targetId, status_conta: desativar ? 'ATIVA' : 'DESATIVADA' },
    data: { status_conta: desativar ? 'DESATIVADA' : 'ATIVA' },
  });

  const usuario = await prisma.usuario.findUnique({ where: { idUSUARIO: targetId }, select: PUBLIC_USER_SELECT });
  return { ...toPublicAdmin(usuario), principal: false };
}

/**
 * Cadastra um administrador (usuario + adm).
 *
 * Recebe dados JÁ VALIDADOS por validateAlunoInput (os campos de um administrador são os mesmos
 * de qualquer usuário):
 *   { nome, sobrenome, username (minúsculo), cpf (só dígitos), data_nascimento (Date),
 *     email (minúsculo), senha }
 *
 * - CPF e senha são gravados como HASH Argon2, igual ao cadastro de aluno (CPF repetido é recusado: 409 genérico).
 * - E-mail e nome de usuário são ÚNICOS: conflito = 409, com o campo marcado.
 * - tipo_usuario = 'ADM' é definido AQUI, nunca pelo cliente.
 * - usuario e adm são criados juntos: se um falhar, nenhum é salvo.
 */
export async function createAdmin(data) {
  // Verificação rápida ANTES do hash (o Argon2 é lento de propósito).
  const conflicts = await findConflicts(data);
  if (hasConflict(conflicts)) throw conflictError(conflicts);

  const [cpfHash, senhaHash] = await Promise.all([argon2.hash(data.cpf), argon2.hash(data.senha)]);

  try {
    const usuario = await prisma.usuario.create({
      data: {
        nome: data.nome,
        sobrenome: data.sobrenome,
        username: data.username,
        cpf: cpfHash,
        cpf_hmac: cpfFingerprint(data.cpf),
        data_nascimento: data.data_nascimento,
        email: data.email,
        senha: senhaHash,
        tipo_usuario: 'ADM',
        // sempre COMUM: o nível PRINCIPAL só nasce em `npm run admin:create` (nunca vem do cliente)
        adm: { create: { nivel: 'COMUM' } },
      },
      select: PUBLIC_USER_SELECT,
    });

    return { ...toPublicAdmin(usuario), principal: false };
  } catch (err) {
    // P2002: dois cadastros simultâneos passaram pela verificação acima. Consultamos o banco
    // de novo para descobrir QUAL campo conflitou (como no cadastro de aluno).
    if (err?.code === 'P2002') {
      const conflicts = await findConflicts(data);
      if (hasConflict(conflicts)) throw conflictError(conflicts);
    }
    throw err; // qualquer outro erro vira 500 no errorHandler
  }
}
