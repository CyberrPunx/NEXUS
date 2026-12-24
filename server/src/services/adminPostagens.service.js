import { visibleImage } from '../utils/accountStatus.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/AppError.js';
import { SUSPENDED_POSTS } from '../validators/postagem.validator.js';

const notFound = () => new AppError(404, 'POST_NOT_FOUND', 'Postagem não encontrada.');
const notSuspended = () => new AppError(409, 'POST_NOT_SUSPENDED', 'Esta postagem não está suspensa.');

/**
 * Suspende uma postagem (só administrador; a rota já barra os demais).
 *
 * - Não pode suspender a própria postagem (o autor, se for administrador, pode excluí-la).
 * - Suspender quem já está suspenso = 409.
 * - Troca o status E grava a moderação (quem, quando, justificativa) na MESMA transação:
 *   ou acontece tudo, ou nada. O `updateMany` condicional ("só se ainda estiver DISPONIVEL")
 *   impede dois administradores de suspender ao mesmo tempo e gravar duas moderações.
 *
 */
export async function suspendPost({ adminId, postId, justificativa }) {
  const post = await prisma.postagem.findUnique({
    where: { idPOSTAGEM: postId },
    select: { USUARIO_idUSUARIO: true, status: true },
  });
  if (!post) throw notFound();
  if (post.USUARIO_idUSUARIO === adminId) {
    throw new AppError(400, 'CANNOT_SUSPEND_OWN_POST', 'Você não pode suspender a sua própria postagem.');
  }
  if (post.status === 'SUSPENSA') {
    throw new AppError(409, 'POST_ALREADY_SUSPENDED', 'Esta postagem já está suspensa.');
  }

  await prisma.$transaction(async (tx) => {
    const { count } = await tx.postagem.updateMany({
      where: { idPOSTAGEM: postId, status: 'DISPONIVEL' },
      data: { status: 'SUSPENSA' },
    });
    if (count === 0) {
      // Mudou entre a leitura e a escrita: outro administrador suspendeu, ou o autor excluiu.
      throw new AppError(409, 'POST_ALREADY_SUSPENDED', 'Esta postagem já está suspensa ou foi excluída.');
    }

    await tx.modera_postagem.create({
      data: {
        acao: 'SUSPENDER',
        data: new Date(),
        justificativa,
        ADM_USUARIO_idUSUARIO: adminId,
        POSTAGEM_idPOSTAGEM: postId,
      },
    });
  });

  return { id: postId, status: 'SUSPENSA' };
}

/**
 * Lista as postagens SUSPENSAS (as mais novas primeiro), 20 por página, para o administrador revisar.
 * Resposta: { postagens, total, pagina, porPagina, totalPaginas }.
 * Cada item traz a postagem, o autor (sem e-mail, cpf nem senha) e a suspensão atual
 * (quando, por quem e a justificativa = a linha de moderação mais recente da postagem).
 * Poucas consultas por página, não importa o tamanho dela (nada de uma consulta por postagem).
 */
export async function listSuspendedPosts({ pagina }) {
  const where = { status: 'SUSPENSA' };
  const [total, rows] = await Promise.all([
    prisma.postagem.count({ where }),
    prisma.postagem.findMany({
      where,
      orderBy: { idPOSTAGEM: 'desc' },
      skip: (pagina - 1) * SUSPENDED_POSTS.porPagina,
      take: SUSPENDED_POSTS.porPagina,
      select: { idPOSTAGEM: true, titulo: true, conteudo: true, imagem: true, data_criacao: true, USUARIO_idUSUARIO: true },
    }),
  ]);

  const postIds = rows.map((row) => row.idPOSTAGEM);
  const moderations = postIds.length
    ? await prisma.modera_postagem.findMany({
        where: { POSTAGEM_idPOSTAGEM: { in: postIds } },
        orderBy: { idMODERA_POSTAGEM: 'desc' },
        select: { POSTAGEM_idPOSTAGEM: true, justificativa: true, data: true, ADM_USUARIO_idUSUARIO: true },
      })
    : [];

  // A primeira linha de cada postagem (já em ordem decrescente) é a mais recente = a suspensão atual.
  const lastByPost = new Map();
  for (const moderation of moderations) {
    if (!lastByPost.has(moderation.POSTAGEM_idPOSTAGEM)) lastByPost.set(moderation.POSTAGEM_idPOSTAGEM, moderation);
  }

  const userIds = [...new Set([...rows.map((row) => row.USUARIO_idUSUARIO), ...[...lastByPost.values()].map((m) => m.ADM_USUARIO_idUSUARIO)])];
  const users = userIds.length
    ? await prisma.usuario.findMany({
        where: { idUSUARIO: { in: userIds } },
        select: { idUSUARIO: true, nome: true, sobrenome: true, username: true, imagem: true, tipo_usuario: true, status_conta: true },
      })
    : [];
  const userById = new Map(users.map((user) => [user.idUSUARIO, user]));

  const postagens = rows.map((row) => {
    const author = userById.get(row.USUARIO_idUSUARIO);
    const last = lastByPost.get(row.idPOSTAGEM);
    const by = last ? userById.get(last.ADM_USUARIO_idUSUARIO) : null;
    return {
      id: row.idPOSTAGEM,
      titulo: row.titulo,
      conteudo: row.conteudo,
      imagem: row.imagem,
      criadaEm: row.data_criacao.toISOString(),
      autor: author
        ? { id: author.idUSUARIO, nome: author.nome, sobrenome: author.sobrenome, username: author.username, imagem: visibleImage(author), tipo_usuario: author.tipo_usuario }
        : null,
      suspensao: last
        ? {
            data: last.data.toISOString(),
            justificativa: last.justificativa,
            por: by ? { nome: by.nome, sobrenome: by.sobrenome, username: by.username } : null,
          }
        : null,
    };
  });

  return {
    postagens,
    total,
    pagina,
    porPagina: SUSPENDED_POSTS.porPagina,
    totalPaginas: Math.max(1, Math.ceil(total / SUSPENDED_POSTS.porPagina)),
  };
}

/**
 * Reativa uma postagem SUSPENSA (só administrador; a rota já barra os demais): volta para DISPONIVEL
 * e grava a moderação (acao 'REATIVAR', quem, quando, justificativa) na MESMA transação.
 * O `updateMany` condicional ("só se ainda estiver SUSPENSA") impede dois administradores de reativarem
 * ao mesmo tempo e gravarem duas moderações. Não existe: 404. Não está suspensa: 409.
 */
export async function reactivatePost({ adminId, postId, justificativa }) {
  const post = await prisma.postagem.findUnique({ where: { idPOSTAGEM: postId }, select: { status: true } });
  if (!post) throw notFound();
  if (post.status !== 'SUSPENSA') throw notSuspended();

  await prisma.$transaction(async (tx) => {
    const { count } = await tx.postagem.updateMany({
      where: { idPOSTAGEM: postId, status: 'SUSPENSA' },
      data: { status: 'DISPONIVEL' },
    });
    if (count === 0) {
      // Mudou entre a leitura e a escrita: outro administrador reativou, ou o autor excluiu.
      const still = await tx.postagem.findUnique({ where: { idPOSTAGEM: postId }, select: { status: true } });
      throw still ? notSuspended() : notFound();
    }

    await tx.modera_postagem.create({
      data: {
        acao: 'REATIVAR',
        data: new Date(),
        justificativa,
        ADM_USUARIO_idUSUARIO: adminId,
        POSTAGEM_idPOSTAGEM: postId,
      },
    });
  });

  return { id: postId, status: 'DISPONIVEL' };
}
