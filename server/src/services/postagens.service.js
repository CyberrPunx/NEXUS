import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/AppError.js';
import {
  NOTIFICATION_TYPES,
  contextOf,
  createNotification,
  createNotificationsBulk,
  deleteNotificationsByIds,
  followableIdsAmong,
} from '../utils/notifications.js';
import { isDeactivated, visibleImage } from '../utils/accountStatus.js';
import { removePostImage, savePostImage } from '../utils/postImage.js';
import { LIKES } from '../validators/postagem.validator.js';

// O "viewer" é quem está logado: { id, tipo } (tipo = 'ADM' ou 'ALUNO'), vindo de req.auth.user.

// Só o que pode ir para o frontend (nunca cpf, senha nem e-mail de outras pessoas).
const AUTHOR_SELECT = {
  idUSUARIO: true,
  nome: true,
  sobrenome: true,
  username: true,
  imagem: true,
  tipo_usuario: true,
  status_conta: true,
};

// Conta desativada: sem foto e com `desativada: true` (o frontend mostra o ícone padrão e não cria link
// para o perfil, que daria 404). Só aparece em comentários e curtidas: as postagens dela somem.
const toPublicUser = (usuario) => ({
  id: usuario.idUSUARIO,
  nome: usuario.nome,
  sobrenome: usuario.sobrenome,
  username: usuario.username,
  imagem: visibleImage(usuario),
  tipo_usuario: usuario.tipo_usuario,
  desativada: isDeactivated(usuario),
});

const isAdmin = (viewer) => viewer.tipo === 'ADM';
const notFound = () => new AppError(404, 'POST_NOT_FOUND', 'Postagem não encontrada.');

// ---------------------------------------------------------------------------
// Montagem da resposta
// ---------------------------------------------------------------------------

/**
 * Transforma linhas de `postagem` no formato que o frontend usa, já com contagens e com o que
 * é específico de QUEM está vendo (curtiu, salvou, segue o autor, pode excluir/suspender).
 * Faz poucas consultas simples para a página inteira (não uma por postagem).
 */
async function buildPosts(rows, viewer) {
  if (rows.length === 0) return [];

  const postIds = rows.map((row) => row.idPOSTAGEM);
  const authorIds = [...new Set(rows.map((row) => row.USUARIO_idUSUARIO))];
  const suspendedIds = isAdmin(viewer)
    ? rows.filter((row) => row.status === 'SUSPENSA').map((row) => row.idPOSTAGEM)
    : [];

  const [authors, likeCounts, commentCounts, myLikes, mySaves, myFollows, suspensions] = await Promise.all([
    prisma.usuario.findMany({ where: { idUSUARIO: { in: authorIds } }, select: AUTHOR_SELECT }),
    prisma.curtida.groupBy({
      by: ['POSTAGEM_idPOSTAGEM'],
      where: { POSTAGEM_idPOSTAGEM: { in: postIds } },
      _count: { _all: true },
    }),
    prisma.comentario.groupBy({
      by: ['POSTAGEM_idPOSTAGEM'],
      where: { POSTAGEM_idPOSTAGEM: { in: postIds } },
      _count: { _all: true },
    }),
    prisma.curtida.findMany({
      where: { USUARIO_idUSUARIO: viewer.id, POSTAGEM_idPOSTAGEM: { in: postIds } },
      select: { POSTAGEM_idPOSTAGEM: true },
    }),
    prisma.salva_postagem.findMany({
      where: { USUARIO_idUSUARIO: viewer.id, POSTAGEM_idPOSTAGEM: { in: postIds } },
      select: { POSTAGEM_idPOSTAGEM: true },
    }),
    prisma.usuario_seguindo.findMany({
      where: { USUARIO_id_seguidor: viewer.id, USUARIO_id_seguido: { in: authorIds } },
      select: { USUARIO_id_seguido: true },
    }),
    suspendedIds.length > 0
      ? prisma.modera_postagem.findMany({
          where: { POSTAGEM_idPOSTAGEM: { in: suspendedIds } },
          orderBy: { idMODERA_POSTAGEM: 'desc' },
          select: { POSTAGEM_idPOSTAGEM: true, justificativa: true, data: true },
        })
      : [],
  ]);

  const authorById = new Map(authors.map((a) => [a.idUSUARIO, a]));
  const likesByPost = new Map(likeCounts.map((c) => [c.POSTAGEM_idPOSTAGEM, c._count._all]));
  const commentsByPost = new Map(commentCounts.map((c) => [c.POSTAGEM_idPOSTAGEM, c._count._all]));
  const liked = new Set(myLikes.map((l) => l.POSTAGEM_idPOSTAGEM));
  const saved = new Set(mySaves.map((s) => s.POSTAGEM_idPOSTAGEM));
  const followed = new Set(myFollows.map((f) => f.USUARIO_id_seguido));
  const lastSuspension = new Map();
  for (const m of suspensions) if (!lastSuspension.has(m.POSTAGEM_idPOSTAGEM)) lastSuspension.set(m.POSTAGEM_idPOSTAGEM, m);

  return rows.map((row) => {
    const author = authorById.get(row.USUARIO_idUSUARIO);
    const isAuthor = row.USUARIO_idUSUARIO === viewer.id;
    const available = row.status === 'DISPONIVEL';
    const suspension = lastSuspension.get(row.idPOSTAGEM);

    return {
      id: row.idPOSTAGEM,
      titulo: row.titulo,
      conteudo: row.conteudo,
      imagem: row.imagem,
      criadaEm: row.data_criacao.toISOString(),
      status: row.status,
      autor: toPublicUser(author),
      totalCurtidas: likesByPost.get(row.idPOSTAGEM) ?? 0,
      totalComentarios: commentsByPost.get(row.idPOSTAGEM) ?? 0,
      curtiu: liked.has(row.idPOSTAGEM),
      salvou: saved.has(row.idPOSTAGEM),
      seguindoAutor: followed.has(row.USUARIO_idUSUARIO),
      ehAutor: isAuthor,
      // O frontend usa isto para montar o menu; o servidor confere de novo em cada ação.
      podeExcluir: isAuthor && available,
      podeSuspender: isAdmin(viewer) && !isAuthor && available,
      // Só administrador vê a suspensão (e só em postagem suspensa).
      ...(suspension ? { suspensao: { justificativa: suspension.justificativa, data: suspension.data.toISOString() } } : {}),
    };
  });
}

// Busca UMA postagem que o viewer pode ver: disponível para todos; suspensa só para administrador.
// Para quem não pode ver, a resposta é igual à de "não existe" (404), sem revelar que existe.
async function findVisiblePost(viewer, postId) {
  const row = await prisma.postagem.findUnique({ where: { idPOSTAGEM: postId } });
  if (!row || (row.status !== 'DISPONIVEL' && !isAdmin(viewer))) throw notFound();
  await assertAuthorActive(row, viewer);
  return row;
}

// Aluno que não está ATIVO (suspenso). Administrador não tem registro de aluno.
const isSuspendedStudent = (usuario) => usuario?.tipo_usuario === 'ALUNO' && usuario.aluno?.status !== 'ATIVO';

// Postagem de conta desativada "não existe" para todos (404), até para administrador: volta na reativação.
// Postagem de ALUNO SUSPENSO "não existe" para quem não é administrador (acesso direto pelo link, curtidas,
// comentários); o administrador continua vendo para conferir. Volta ao normal quando a suspensão é retirada.
async function assertAuthorActive(row, viewer) {
  const author = await prisma.usuario.findUnique({
    where: { idUSUARIO: row.USUARIO_idUSUARIO },
    select: { status_conta: true, tipo_usuario: true, aluno: { select: { status: true } } },
  });
  if (!author || isDeactivated(author)) throw notFound();
  if (isSuspendedStudent(author) && !isAdmin(viewer)) throw notFound();
}

// Para curtir, salvar e comentar: só em postagem DISPONÍVEL (até administrador).
async function findAvailablePost(viewer, postId) {
  const row = await prisma.postagem.findUnique({ where: { idPOSTAGEM: postId } });
  if (!row || row.status !== 'DISPONIVEL') throw notFound();
  await assertAuthorActive(row, viewer);
  return row;
}

// ---------------------------------------------------------------------------
// Criar, listar, ver
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Notificações geradas por postagens (tipos CURTIDA_POST, COMENTARIO_POST e POST_USUARIO_SEGUIDO)
// ---------------------------------------------------------------------------

const POST_IMAGE_ONLY = 'Postagem com imagem';

/**
 * Quem segue o autor recebe "publicou uma nova postagem". Ficam de fora: alunos suspensos e quem
 * desligou as notificações desse perfil (USUARIO_NOTIFICACAO = DESATIVADO; sem linha = ligado).
 */
async function notifyFollowersOfNewPost(tx, authorId, post) {
  const follows = await tx.usuario_seguindo.findMany({ where: { USUARIO_id_seguido: authorId }, select: { USUARIO_id_seguidor: true } });
  const followerIds = follows.map((f) => f.USUARIO_id_seguidor).filter((id) => id !== authorId);
  if (followerIds.length === 0) return;

  const [followable, muted] = await Promise.all([
    followableIdsAmong(tx, followerIds),
    tx.usuario_notificacao.findMany({
      where: { USUARIO_SEGUINDO_USUARIO_id_seguido: authorId, USUARIO_SEGUINDO_USUARIO_id_seguidor: { in: followerIds }, notificacao: 'DESATIVADO' },
      select: { USUARIO_SEGUINDO_USUARIO_id_seguidor: true },
    }),
  ]);
  const mutedIds = new Set(muted.map((m) => m.USUARIO_SEGUINDO_USUARIO_id_seguidor));
  const recipients = followerIds.filter((id) => followable.has(id) && !mutedIds.has(id));

  const created = await createNotificationsBulk(tx, {
    tipo: NOTIFICATION_TYPES.postagemSeguido,
    ator: authorId,
    mensagem: contextOf(post, POST_IMAGE_ONLY),
    recipients,
  });
  if (created.length > 0) {
    await tx.notificacao_postagem.createMany({
      data: created.map((n) => ({ NOTIFICACAO_idNOTIFICACAO: n.id, POSTAGEM_idPOSTAGEM: post.idPOSTAGEM })),
    });
  }
}

/**
 * Cria a postagem. A imagem (opcional) só é gravada em disco depois que o conteúdo foi conferido
 * e, se o banco falhar, o arquivo é removido: não sobra imagem sem postagem.
 */
export async function createPost(viewer, { titulo, conteudo }, file) {
  const imagem = file ? await savePostImage(file) : null;

  let row;
  try {
    // Numa transação só: a postagem e as notificações "fulano publicou uma nova postagem" para quem o segue.
    row = await prisma.$transaction(async (tx) => {
      const created = await tx.postagem.create({
        data: {
          titulo,
          conteudo,
          imagem,
          data_criacao: new Date(),
          status: 'DISPONIVEL',
          USUARIO_idUSUARIO: viewer.id,
        },
      });
      await notifyFollowersOfNewPost(tx, viewer.id, created);
      return created;
    });
  } catch (err) {
    await removePostImage(imagem);
    throw err;
  }

  const [post] = await buildPosts([row], viewer);
  return post;
}

// Conta que não foi desativada pela própria pessoa (ou pelo administrador principal).
const ACTIVE_ACCOUNT = { status_conta: 'ATIVA' };
// Autor cujas postagens aparecem no feed e nos Salvos: conta ativa e, sendo aluno, não suspenso
// (a mesma regra de "seguível" de usuarios.service.js).
const FEED_AUTHOR = {
  ...ACTIVE_ACCOUNT,
  OR: [{ tipo_usuario: 'ADM' }, { tipo_usuario: 'ALUNO', aluno: { is: { status: 'ATIVO' } } }],
};

/**
 * Feed. Só postagens DISPONÍVEIS (suspensas não aparecem para ninguém, nem para administrador:
 * elas ficam na lista de moderação). Mais recentes primeiro.
 *
 * - aba 'recentes': todas.   - aba 'seguindo': só de quem o viewer segue.
 * - aba 'salvos': só as que o viewer salvou (página Salvos). A tabela SALVA_POSTAGEM não guarda a data em
 *   que se salvou, então a ordem é a mesma das outras abas: a postagem mais nova primeiro.
 * - autor: só as desse usuário (usado no Perfil); tem prioridade sobre a aba.
 *
 * Paginação por cursor (antesDe = id da última postagem já mostrada): não repete nem pula
 * nada, mesmo que apareçam postagens novas enquanto a pessoa rola a lista.
 * Devolve { postagens, temMais }.
 */
export async function listPosts(viewer, { aba, autor, antesDe, limite }) {
  // Postagens de conta desativada somem de todas as abas (e voltam quando a conta é reativada).
  // Postagens de ALUNO SUSPENSO somem do feed (Recentes e Seguindo) e dos Salvos de todo mundo, e
  // voltam quando a suspensão é retirada. A lista de um perfil (`autor`) mostra as postagens do aluno
  // suspenso só para administrador (para conferir quem foi suspenso); para os demais, 404 (ver abaixo).
  const where = { status: 'DISPONIVEL', usuario: { is: autor ? ACTIVE_ACCOUNT : FEED_AUTHOR } };
  if (antesDe) where.idPOSTAGEM = { lt: antesDe };

  if (autor) {
    const user = await prisma.usuario.findUnique({
      where: { username: autor },
      select: { idUSUARIO: true, status_conta: true, tipo_usuario: true, aluno: { select: { status: true } } },
    });
    if (!user || isDeactivated(user)) throw new AppError(404, 'USER_NOT_FOUND', 'Usuário não encontrado.');
    // Perfil de aluno suspenso: só o administrador vê as postagens (igual ao perfil, que é 404 para os demais).
    if (isSuspendedStudent(user) && !isAdmin(viewer)) throw new AppError(404, 'USER_NOT_FOUND', 'Usuário não encontrado.');
    where.USUARIO_idUSUARIO = user.idUSUARIO;
  } else if (aba === 'seguindo') {
    const follows = await prisma.usuario_seguindo.findMany({
      where: { USUARIO_id_seguidor: viewer.id },
      select: { USUARIO_id_seguido: true },
    });
    if (follows.length === 0) return { postagens: [], temMais: false };
    where.USUARIO_idUSUARIO = { in: follows.map((f) => f.USUARIO_id_seguido) };
  } else if (aba === 'salvos') {
    // Só as do próprio viewer (o id vem da sessão). Postagem suspensa continua salva, mas some daqui
    // (o filtro status = DISPONIVEL vale para todos) e volta se for reativada.
    const saves = await prisma.salva_postagem.findMany({
      where: { USUARIO_idUSUARIO: viewer.id },
      select: { POSTAGEM_idPOSTAGEM: true },
    });
    if (saves.length === 0) return { postagens: [], temMais: false };
    where.idPOSTAGEM = { ...where.idPOSTAGEM, in: saves.map((s) => s.POSTAGEM_idPOSTAGEM) };
  }

  const rows = await prisma.postagem.findMany({
    where,
    orderBy: { idPOSTAGEM: 'desc' },
    take: limite + 1, // um a mais só para saber se há mais páginas
  });

  return { postagens: await buildPosts(rows.slice(0, limite), viewer), temMais: rows.length > limite };
}

/** Uma postagem (página individual). Suspensa: 404, exceto para administrador. */
export async function getPost(viewer, postId) {
  const row = await findVisiblePost(viewer, postId);
  const [post] = await buildPosts([row], viewer);
  return post;
}

// ---------------------------------------------------------------------------
// Curtir e salvar (idempotentes: repetir o pedido não dá erro, o resultado é o mesmo)
// ---------------------------------------------------------------------------

const countLikes = (postId) => prisma.curtida.count({ where: { POSTAGEM_idPOSTAGEM: postId } });

// P2002 = a chave primária já existe (já curtiu/salvou, ou dois cliques ao mesmo tempo).
// P2003 = a postagem foi apagada no meio do caminho.
function ignoreDuplicate(err) {
  if (err?.code === 'P2002') return;
  if (err?.code === 'P2003') throw notFound();
  throw err;
}

export async function likePost(viewer, postId) {
  const post = await findAvailablePost(viewer, postId);
  try {
    // A curtida e a notificação para o autor ("curtiu sua postagem") nascem juntas. Curtir a própria
    // postagem não notifica ninguém. Se a curtida já existe (P2002), a transação inteira é desfeita:
    // nada é duplicado, inclusive a notificação.
    await prisma.$transaction(async (tx) => {
      await tx.curtida.create({
        data: { USUARIO_idUSUARIO: viewer.id, POSTAGEM_idPOSTAGEM: postId, data: new Date() },
      });
      if (post.USUARIO_idUSUARIO !== viewer.id) {
        const n = await createNotification(tx, {
          tipo: NOTIFICATION_TYPES.curtida,
          notificado: post.USUARIO_idUSUARIO,
          ator: viewer.id,
          mensagem: contextOf(post, POST_IMAGE_ONLY),
        });
        await tx.notificacao_curtida.create({
          data: { NOTIFICACAO_idNOTIFICACAO: n.idNOTIFICACAO, CURTIDA_USUARIO_idUSUARIO: viewer.id, CURTIDA_POSTAGEM_idPOSTAGEM: postId },
        });
      }
    });
  } catch (err) {
    ignoreDuplicate(err);
  }
  return { curtiu: true, totalCurtidas: await countLikes(postId) };
}

export async function unlikePost(viewer, postId) {
  await findAvailablePost(viewer, postId);
  // Descurtir apaga também a notificação dela (o banco só apaga a "ligação"; a notificação ficaria órfã,
  // e curtir de novo geraria uma segunda notificação para a mesma pessoa).
  await prisma.$transaction(async (tx) => {
    const links = await tx.notificacao_curtida.findMany({
      where: { CURTIDA_USUARIO_idUSUARIO: viewer.id, CURTIDA_POSTAGEM_idPOSTAGEM: postId },
      select: { NOTIFICACAO_idNOTIFICACAO: true },
    });
    await tx.curtida.deleteMany({ where: { USUARIO_idUSUARIO: viewer.id, POSTAGEM_idPOSTAGEM: postId } });
    await deleteNotificationsByIds(tx, links.map((l) => l.NOTIFICACAO_idNOTIFICACAO));
  });
  return { curtiu: false, totalCurtidas: await countLikes(postId) };
}

export async function savePost(viewer, postId) {
  await findAvailablePost(viewer, postId);
  try {
    await prisma.salva_postagem.create({ data: { USUARIO_idUSUARIO: viewer.id, POSTAGEM_idPOSTAGEM: postId } });
  } catch (err) {
    ignoreDuplicate(err);
  }
  return { salvou: true };
}

export async function unsavePost(viewer, postId) {
  await findAvailablePost(viewer, postId);
  await prisma.salva_postagem.deleteMany({ where: { USUARIO_idUSUARIO: viewer.id, POSTAGEM_idPOSTAGEM: postId } });
  return { salvou: false };
}

/**
 * Quem curtiu (janela "Curtidas"). Mais recentes primeiro; cada pessoa vem com `seguindo`
 * (o viewer já segue?) e `eu` (é o próprio viewer?) para o botão Seguir da lista.
 */
export async function listLikes(viewer, postId, { pagina }) {
  await findVisiblePost(viewer, postId);

  const where = { POSTAGEM_idPOSTAGEM: postId };
  const [total, likes] = await Promise.all([
    prisma.curtida.count({ where }),
    prisma.curtida.findMany({
      where,
      orderBy: [{ data: 'desc' }, { USUARIO_idUSUARIO: 'desc' }],
      skip: (pagina - 1) * LIKES.porPagina,
      take: LIKES.porPagina,
      select: { USUARIO_idUSUARIO: true },
    }),
  ]);

  const ids = likes.map((like) => like.USUARIO_idUSUARIO);
  const [users, follows] = ids.length
    ? await Promise.all([
        prisma.usuario.findMany({ where: { idUSUARIO: { in: ids } }, select: AUTHOR_SELECT }),
        prisma.usuario_seguindo.findMany({
          where: { USUARIO_id_seguidor: viewer.id, USUARIO_id_seguido: { in: ids } },
          select: { USUARIO_id_seguido: true },
        }),
      ])
    : [[], []];

  const byId = new Map(users.map((u) => [u.idUSUARIO, u]));
  const followed = new Set(follows.map((f) => f.USUARIO_id_seguido));

  return {
    usuarios: ids
      .filter((id) => byId.has(id))
      .map((id) => ({ ...toPublicUser(byId.get(id)), seguindo: followed.has(id), eu: id === viewer.id })),
    total,
    pagina,
    porPagina: LIKES.porPagina,
    totalPaginas: Math.max(1, Math.ceil(total / LIKES.porPagina)),
  };
}

// ---------------------------------------------------------------------------
// Comentários
// ---------------------------------------------------------------------------

// Além do texto, o comentário diz o que QUEM VÊ pode fazer: `ehAutor`/`podeExcluir` (só o próprio
// autor exclui; administrador também não apaga comentário alheio) e `seguindoAutor` (para o
// Seguir/Seguindo do menu). O servidor confere de novo em toda ação.
const toComment = (row, author, viewer, followed = new Set()) => {
  const isAuthor = row.USUARIO_idUSUARIO === viewer.id;
  return {
    id: row.idCOMENTARIO,
    comentario: row.comentario,
    criadoEm: row.data.toISOString(),
    autor: toPublicUser(author),
    ehAutor: isAuthor,
    podeExcluir: isAuthor,
    seguindoAutor: !isAuthor && followed.has(row.USUARIO_idUSUARIO),
  };
};

/** Comentários, mais recentes primeiro, com paginação por cursor (antesDe = id do último mostrado). */
export async function listComments(viewer, postId, { antesDe, limite }) {
  await findVisiblePost(viewer, postId);

  const where = { POSTAGEM_idPOSTAGEM: postId };
  const [total, rows] = await Promise.all([
    prisma.comentario.count({ where }),
    prisma.comentario.findMany({
      where: antesDe ? { ...where, idCOMENTARIO: { lt: antesDe } } : where,
      orderBy: { idCOMENTARIO: 'desc' },
      take: limite + 1,
    }),
  ]);

  const page = rows.slice(0, limite);
  const authorIds = [...new Set(page.map((row) => row.USUARIO_idUSUARIO))];
  const authors = authorIds.length
    ? await prisma.usuario.findMany({ where: { idUSUARIO: { in: authorIds } }, select: AUTHOR_SELECT })
    : [];
  const byId = new Map(authors.map((a) => [a.idUSUARIO, a]));

  const otherIds = authorIds.filter((id) => id !== viewer.id);
  const follows = otherIds.length
    ? await prisma.usuario_seguindo.findMany({
        where: { USUARIO_id_seguidor: viewer.id, USUARIO_id_seguido: { in: otherIds } },
        select: { USUARIO_id_seguido: true },
      })
    : [];
  const followed = new Set(follows.map((f) => f.USUARIO_id_seguido));

  return {
    comentarios: page
      .filter((row) => byId.has(row.USUARIO_idUSUARIO))
      .map((row) => toComment(row, byId.get(row.USUARIO_idUSUARIO), viewer, followed)),
    temMais: rows.length > limite,
    total,
  };
}

export async function createComment(viewer, postId, { comentario }) {
  const post = await findAvailablePost(viewer, postId);

  let row;
  try {
    // O comentário e a notificação para o autor da postagem ("comentou na sua postagem") nascem juntos.
    // Comentar na própria postagem não notifica ninguém.
    row = await prisma.$transaction(async (tx) => {
      const created = await tx.comentario.create({
        data: { comentario, data: new Date(), USUARIO_idUSUARIO: viewer.id, POSTAGEM_idPOSTAGEM: postId },
      });
      if (post.USUARIO_idUSUARIO !== viewer.id) {
        const n = await createNotification(tx, {
          tipo: NOTIFICATION_TYPES.comentario,
          notificado: post.USUARIO_idUSUARIO,
          ator: viewer.id,
          mensagem: contextOf(post, POST_IMAGE_ONLY),
        });
        await tx.notificacao_comentario.create({
          data: { NOTIFICACAO_idNOTIFICACAO: n.idNOTIFICACAO, COMENTARIO_idCOMENTARIO: created.idCOMENTARIO },
        });
      }
      return created;
    });
  } catch (err) {
    if (err?.code === 'P2003') throw notFound(); // postagem apagada no meio do caminho
    throw err;
  }

  const author = await prisma.usuario.findUnique({ where: { idUSUARIO: viewer.id }, select: AUTHOR_SELECT });
  const totalComentarios = await prisma.comentario.count({ where: { POSTAGEM_idPOSTAGEM: postId } });
  return { comentario: toComment(row, author, viewer), totalComentarios };
}

// ---------------------------------------------------------------------------
// Excluir comentário (só o autor)
// ---------------------------------------------------------------------------

const commentNotFound = () => new AppError(404, 'COMMENT_NOT_FOUND', 'Comentário não encontrado.');

/**
 * Exclusão DEFINITIVA de um comentário, só pelo próprio autor (quem não é o autor leva 403,
 * inclusive administrador). Vale para quem pode ver a postagem (postagem inexistente, ou suspensa
 * para um aluno, é 404 como no resto). O comentário precisa ser DESSA postagem.
 *
 * Numa transação só: levanta as notificações ligadas ao comentário, apaga o comentário
 * (condicional ao autor, contra corrida) e depois apaga essas notificações, que o banco não
 * apaga sozinho. Devolve o total atualizado de comentários da postagem.
 */
export async function deleteComment(viewer, postId, commentId) {
  await findVisiblePost(viewer, postId);

  const row = await prisma.comentario.findUnique({
    where: { idCOMENTARIO: commentId },
    select: { USUARIO_idUSUARIO: true, POSTAGEM_idPOSTAGEM: true },
  });
  if (!row || row.POSTAGEM_idPOSTAGEM !== postId) throw commentNotFound();
  if (row.USUARIO_idUSUARIO !== viewer.id) {
    throw new AppError(403, 'NOT_COMMENT_AUTHOR', 'Só quem escreveu pode excluir este comentário.');
  }

  await prisma.$transaction(async (tx) => {
    const notifications = await tx.notificacao_comentario.findMany({
      where: { COMENTARIO_idCOMENTARIO: commentId },
      select: { NOTIFICACAO_idNOTIFICACAO: true },
    });

    const { count } = await tx.comentario.deleteMany({
      where: { idCOMENTARIO: commentId, POSTAGEM_idPOSTAGEM: postId, USUARIO_idUSUARIO: viewer.id },
    });
    if (count === 0) throw commentNotFound(); // já foi apagado (duas abas / duplo clique)

    if (notifications.length > 0) {
      await tx.notificacao.deleteMany({
        where: { idNOTIFICACAO: { in: notifications.map((n) => n.NOTIFICACAO_idNOTIFICACAO) } },
      });
    }
  });

  return { excluido: true, totalComentarios: await prisma.comentario.count({ where: { POSTAGEM_idPOSTAGEM: postId } }) };
}

// ---------------------------------------------------------------------------
// Excluir (só o autor)
// ---------------------------------------------------------------------------

/**
 * Exclusão DEFINITIVA, só pelo próprio autor.
 *
 * Quem NÃO é o autor leva 403, inclusive administrador (administrador suspende, não apaga).
 * Postagem suspensa não pode ser excluída (preserva o histórico de moderação, que o banco
 * apagaria junto): para quem não é administrador ela "não existe" (404); para o administrador
 * autor, 409.
 *
 * Numa transação só:
 *  1. levanta as notificações ligadas à postagem, às curtidas e aos comentários dela;
 *  2. apaga a postagem (o banco apaga em cascata curtidas, comentários, salvos e moderação);
 *  3. apaga essas notificações, que o banco NÃO apaga sozinho e ficariam órfãs.
 * A imagem é removida do disco depois que a transação deu certo.
 */
export async function deletePost(viewer, postId) {
  const post = await prisma.postagem.findUnique({
    where: { idPOSTAGEM: postId },
    select: { USUARIO_idUSUARIO: true, status: true, imagem: true },
  });

  if (!post || (post.status !== 'DISPONIVEL' && !isAdmin(viewer))) throw notFound();
  if (post.USUARIO_idUSUARIO !== viewer.id) {
    throw new AppError(403, 'NOT_POST_AUTHOR', 'Só quem publicou pode excluir esta postagem.');
  }
  if (post.status !== 'DISPONIVEL') {
    throw new AppError(
      409,
      'POST_SUSPENDED',
      'Esta postagem está suspensa e não pode ser excluída. Reative-a antes de excluir.',
    );
  }

  await prisma.$transaction(async (tx) => {
    const [aboutPost, aboutLikes, comments] = await Promise.all([
      tx.notificacao_postagem.findMany({ where: { POSTAGEM_idPOSTAGEM: postId }, select: { NOTIFICACAO_idNOTIFICACAO: true } }),
      tx.notificacao_curtida.findMany({ where: { CURTIDA_POSTAGEM_idPOSTAGEM: postId }, select: { NOTIFICACAO_idNOTIFICACAO: true } }),
      tx.comentario.findMany({ where: { POSTAGEM_idPOSTAGEM: postId }, select: { idCOMENTARIO: true } }),
    ]);
    const aboutComments = comments.length
      ? await tx.notificacao_comentario.findMany({
          where: { COMENTARIO_idCOMENTARIO: { in: comments.map((c) => c.idCOMENTARIO) } },
          select: { NOTIFICACAO_idNOTIFICACAO: true },
        })
      : [];
    const notificationIds = [...aboutPost, ...aboutLikes, ...aboutComments].map((n) => n.NOTIFICACAO_idNOTIFICACAO);

    // Condicional: só apaga se ainda for do autor E ainda estiver disponível. Se um administrador
    // suspendeu neste instante, nada é apagado (count 0) e a transação inteira é desfeita.
    const { count } = await tx.postagem.deleteMany({
      where: { idPOSTAGEM: postId, USUARIO_idUSUARIO: viewer.id, status: 'DISPONIVEL' },
    });
    if (count === 0) {
      throw new AppError(409, 'POST_CHANGED', 'A postagem foi alterada. Atualize a página e tente de novo.');
    }

    // Depois da postagem: só agora as linhas que apontam para essas notificações já sumiram.
    if (notificationIds.length > 0) {
      await tx.notificacao.deleteMany({ where: { idNOTIFICACAO: { in: notificationIds } } });
    }
  });

  await removePostImage(post.imagem);
  return { excluida: true };
}
