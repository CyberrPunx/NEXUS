import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/AppError.js';
import { visibleImage } from '../utils/accountStatus.js';
import { NOTIFICATION_TYPES as T, deleteNotificationsByIds, followableIdsAmong } from '../utils/notifications.js';

// O "viewer" é quem está logado: { id, tipo }. Cada pessoa só vê e apaga as PRÓPRIAS notificações.

const PUBLIC_SELECT = { idUSUARIO: true, nome: true, sobrenome: true, username: true, imagem: true, tipo_usuario: true, status_conta: true };

const toPublicUser = (u) => ({
  id: u.idUSUARIO,
  nome: u.nome,
  sobrenome: u.sobrenome,
  username: u.username,
  imagem: visibleImage(u),
  tipo_usuario: u.tipo_usuario,
});

// Cada aba mostra alguns tipos.
const TABS = {
  todas: Object.values(T),
  interacoes: [T.curtida, T.comentario, T.postagemSeguido],
  seguidores: [T.seguidor],
  avisos: [T.aviso],
};

const SCAN_ROUNDS = 5; // quantas "rodadas" de leitura para preencher uma página quando há itens escondidos
const notFound = () => new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notificação não encontrada.');

/**
 * Transforma linhas de NOTIFICACAO nos itens da tela, já descartando o que não pode aparecer:
 *  - quem fez a ação é aluno suspenso, tem a conta desativada (ou não existe mais);
 *  - a postagem é suspensa ou foi apagada; o aviso foi apagado;
 *  - notificação "órfã" (sem a linha de ligação com o fato).
 * Poucas consultas por rodada (nenhuma por item).
 */
async function buildItems(rows, viewer) {
  if (rows.length === 0) return [];
  const idsOf = (tipo) => rows.filter((r) => r.tipo === tipo).map((r) => r.idNOTIFICACAO);
  const byType = { curtida: idsOf(T.curtida), comentario: idsOf(T.comentario), postagem: idsOf(T.postagemSeguido), seguidor: idsOf(T.seguidor), aviso: idsOf(T.aviso) };
  const linkWhere = (ids) => ({ NOTIFICACAO_idNOTIFICACAO: { in: ids } });
  const none = Promise.resolve([]);

  const [likeLinks, commentLinks, postLinks, followLinks, noticeLinks] = await Promise.all([
    byType.curtida.length ? prisma.notificacao_curtida.findMany({ where: linkWhere(byType.curtida) }) : none,
    byType.comentario.length ? prisma.notificacao_comentario.findMany({ where: linkWhere(byType.comentario) }) : none,
    byType.postagem.length ? prisma.notificacao_postagem.findMany({ where: linkWhere(byType.postagem) }) : none,
    byType.seguidor.length ? prisma.notificacao_seguidor.findMany({ where: linkWhere(byType.seguidor) }) : none,
    byType.aviso.length ? prisma.notificacao_aviso.findMany({ where: linkWhere(byType.aviso) }) : none,
  ]);

  // comentário -> postagem em que foi feito
  const commentIds = commentLinks.map((l) => l.COMENTARIO_idCOMENTARIO);
  const comments = commentIds.length
    ? await prisma.comentario.findMany({ where: { idCOMENTARIO: { in: commentIds } }, select: { idCOMENTARIO: true, POSTAGEM_idPOSTAGEM: true } })
    : [];
  const postOfComment = new Map(comments.map((c) => [c.idCOMENTARIO, c.POSTAGEM_idPOSTAGEM]));

  // notificação -> id da postagem / do aviso / do perfil de quem seguiu
  const postOf = new Map();
  for (const l of likeLinks) postOf.set(l.NOTIFICACAO_idNOTIFICACAO, l.CURTIDA_POSTAGEM_idPOSTAGEM);
  for (const l of commentLinks) postOf.set(l.NOTIFICACAO_idNOTIFICACAO, postOfComment.get(l.COMENTARIO_idCOMENTARIO));
  for (const l of postLinks) postOf.set(l.NOTIFICACAO_idNOTIFICACAO, l.POSTAGEM_idPOSTAGEM);
  const noticeOf = new Map(noticeLinks.map((l) => [l.NOTIFICACAO_idNOTIFICACAO, l.AVISO_idAVISO]));
  const followLinked = new Set(followLinks.map((l) => l.NOTIFICACAO_idNOTIFICACAO));

  const postIds = [...new Set([...postOf.values()].filter((id) => id !== undefined))];
  const noticeIds = [...new Set(noticeOf.values())];
  const actorIds = [...new Set(rows.map((r) => r.USUARIO_idUSUARIO_ATOR).filter((id) => id !== null))];

  const [posts, notices, actors, followable, mine] = await Promise.all([
    postIds.length ? prisma.postagem.findMany({ where: { idPOSTAGEM: { in: postIds } }, select: { idPOSTAGEM: true, status: true } }) : none,
    noticeIds.length ? prisma.aviso.findMany({ where: { idAVISO: { in: noticeIds } }, select: { idAVISO: true, status: true } }) : none,
    actorIds.length ? prisma.usuario.findMany({ where: { idUSUARIO: { in: actorIds } }, select: PUBLIC_SELECT }) : none,
    followableIdsAmong(prisma, actorIds),
    byType.seguidor.length && actorIds.length
      ? prisma.usuario_seguindo.findMany({ where: { USUARIO_id_seguidor: viewer.id, USUARIO_id_seguido: { in: actorIds } }, select: { USUARIO_id_seguido: true } })
      : none,
  ]);

  const availablePost = new Set(posts.filter((p) => p.status === 'DISPONIVEL').map((p) => p.idPOSTAGEM));
  const availableNotice = new Set(notices.filter((a) => a.status === 'DISPONIVEL').map((a) => a.idAVISO));
  const actorById = new Map(actors.map((a) => [a.idUSUARIO, a]));
  const iFollow = new Set(mine.map((m) => m.USUARIO_id_seguido));

  const items = [];
  for (const row of rows) {
    const actorId = row.USUARIO_idUSUARIO_ATOR;
    if (!followable.has(actorId) || !actorById.has(actorId)) continue; // (ator nulo também cai aqui)

    const item = {
      id: row.idNOTIFICACAO,
      tipo: row.tipo,
      criadaEm: row.data.toISOString(),
      ator: toPublicUser(actorById.get(actorId)),
      contexto: null,
      postagemId: null,
      avisoId: null,
      euSigo: null,
    };

    if (row.tipo === T.seguidor) {
      if (!followLinked.has(row.idNOTIFICACAO)) continue;
      item.euSigo = iFollow.has(actorId);
    } else if (row.tipo === T.aviso) {
      const noticeId = noticeOf.get(row.idNOTIFICACAO);
      if (noticeId === undefined || !availableNotice.has(noticeId)) continue;
      item.avisoId = noticeId;
      item.contexto = row.mensagem;
    } else {
      const postId = postOf.get(row.idNOTIFICACAO);
      if (postId === undefined || !availablePost.has(postId)) continue;
      item.postagemId = postId;
      item.contexto = row.mensagem;
    }
    items.push(item);
  }
  return items;
}

/**
 * GET /api/notificacoes. Mais recentes primeiro (por id, que cresce com o tempo), cursor `antesDe`.
 * Se uma leitura traz itens que precisam ficar escondidos, lê mais algumas rodadas para preencher a página.
 * Devolve { notificacoes, temMais, proximo } (`proximo` = valor para `antesDe` na próxima página).
 */
export async function listNotifications(viewer, { aba, antesDe, limite }) {
  const where = { USUARIO_idUSUARIO_NOTIFICADO: viewer.id, tipo: { in: TABS[aba] } };
  let cursor = antesDe;
  let collected = [];
  let hasMoreRows = false;
  let lastScanned = null;

  for (let round = 0; round < SCAN_ROUNDS && collected.length < limite; round += 1) {
    const rows = await prisma.notificacao.findMany({
      where: cursor ? { ...where, idNOTIFICACAO: { lt: cursor } } : where,
      orderBy: { idNOTIFICACAO: 'desc' },
      take: limite + 1,
    });
    hasMoreRows = rows.length > limite;
    const page = rows.slice(0, limite);
    if (page.length === 0) break;
    lastScanned = page.at(-1).idNOTIFICACAO;
    collected = collected.concat(await buildItems(page, viewer));
    if (!hasMoreRows) break;
    cursor = lastScanned;
  }

  if (collected.length > limite) {
    const notificacoes = collected.slice(0, limite);
    return { notificacoes, temMais: true, proximo: notificacoes.at(-1).id };
  }
  return { notificacoes: collected, temMais: hasMoreRows, proximo: hasMoreRows ? lastScanned : null };
}

/**
 * GET /api/notificacoes/resumo. Só o id da notificação mais recente QUE A PESSOA CONSEGUE VER (ou null).
 * O sino do menu compara esse id com o último que a pessoa já viu. Reaproveita a listagem, então vale
 * as mesmas regras de visibilidade (postagem/aviso suspenso ou excluído não conta).
 */
export async function notificationSummary(viewer) {
  const { notificacoes } = await listNotifications(viewer, { aba: 'todas', limite: 1 });
  return { ultimoId: notificacoes[0]?.id ?? null };
}

/** DELETE /api/notificacoes/:id. Só a própria; as dos outros "não existem" (404). */
export async function deleteNotification(viewer, notificationId) {
  await prisma.$transaction(async (tx) => {
    // O dono é conferido AQUI, na hora de apagar (também protege contra corrida com "Limpar tudo" em outra aba).
    const mine = await tx.notificacao.findMany({ where: { idNOTIFICACAO: notificationId, USUARIO_idUSUARIO_NOTIFICADO: viewer.id } });
    if (mine.length === 0) throw notFound();
    await deleteNotificationsByIds(tx, [notificationId]);
  });
  return { excluida: true };
}

/** DELETE /api/notificacoes. Apaga TODAS as notificações de quem está logado (inclusive as escondidas). */
export async function clearNotifications(viewer) {
  const excluidas = await prisma.$transaction(async (tx) => {
    const rows = await tx.notificacao.findMany({ where: { USUARIO_idUSUARIO_NOTIFICADO: viewer.id }, select: { idNOTIFICACAO: true } });
    return deleteNotificationsByIds(tx, rows.map((r) => r.idNOTIFICACAO));
  });
  return { excluidas };
}
