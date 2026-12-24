import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/AppError.js';
import {
  NOTIFICATION_TYPES,
  contextOf,
  createNotificationsBulk,
  followableIdsAmong,
} from '../utils/notifications.js';
import { isDeactivated, visibleImage } from '../utils/accountStatus.js';
import { removeNoticeImage, saveNoticeImage } from '../utils/noticeImage.js';

// O "viewer" é quem está logado: { id, tipo } (tipo = 'ADM' ou 'ALUNO'), vindo de req.auth.user.

// Só o que pode ir para o frontend (nunca cpf, senha nem e-mail).
const AUTHOR_SELECT = {
  idUSUARIO: true,
  nome: true,
  sobrenome: true,
  username: true,
  imagem: true,
  tipo_usuario: true,
  status_conta: true,
};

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
const notFound = () => new AppError(404, 'NOTICE_NOT_FOUND', 'Aviso não encontrado.');

/**
 * Transforma linhas de `aviso` no formato do frontend. Avisos não têm curtidas, comentários nem "salvar":
 * só o autor (um administrador) e as flags de permissão. Uma consulta de autores para a página inteira.
 */
async function buildNotices(rows, viewer) {
  if (rows.length === 0) return [];

  const authorIds = [...new Set(rows.map((row) => row.ADM_USUARIO_idUSUARIO))];
  const authors = await prisma.usuario.findMany({ where: { idUSUARIO: { in: authorIds } }, select: AUTHOR_SELECT });
  const authorById = new Map(authors.map((a) => [a.idUSUARIO, a]));

  return rows.map((row) => {
    const isAuthor = row.ADM_USUARIO_idUSUARIO === viewer.id;
    return {
      id: row.idAVISO,
      titulo: row.titulo,
      conteudo: row.conteudo,
      imagem: row.imagem,
      criadoEm: row.data_criacao.toISOString(),
      autor: toPublicUser(authorById.get(row.ADM_USUARIO_idUSUARIO)),
      ehAutor: isAuthor,
      // Só o administrador que publicou exclui (o frontend usa isto para montar o menu; o servidor confere de novo).
      podeExcluir: isAuthor && isAdmin(viewer),
    };
  });
}

// Só avisos DISPONÍVEIS existem para o resto do sistema (a coluna `status` também aceita SUSPENSA,
// mas esta fase não tem suspensão de avisos): qualquer outro valor é tratado como "não existe".
async function findAvailableNotice(noticeId) {
  const row = await prisma.aviso.findUnique({ where: { idAVISO: noticeId } });
  if (!row || row.status !== 'DISPONIVEL') throw notFound();
  return row;
}

/**
 * Cria o aviso. Só administrador (conferido aqui também, não só na rota). A imagem (opcional) só é gravada
 * em disco depois de conferido o conteúdo e, se o banco falhar, o arquivo é removido.
 */
export async function createNotice(viewer, { titulo, conteudo }, file) {
  if (!isAdmin(viewer)) throw new AppError(403, 'FORBIDDEN', 'Só administradores podem publicar avisos.');

  const imagem = file ? await saveNoticeImage(file) : null;

  let row;
  try {
    // Numa transação só: o aviso e uma notificação "publicou um novo aviso" para cada pessoa que pode vê-lo
    // (administradores e alunos ativos, menos quem publicou).
    row = await prisma.$transaction(async (tx) => {
      const created = await tx.aviso.create({
        data: {
          titulo,
          conteudo,
          imagem,
          data_criacao: new Date(),
          status: 'DISPONIVEL',
          ADM_USUARIO_idUSUARIO: viewer.id,
        },
      });

      const everyone = await tx.usuario.findMany({ where: { idUSUARIO: { not: viewer.id } }, select: { idUSUARIO: true } });
      const followable = await followableIdsAmong(tx, everyone.map((u) => u.idUSUARIO));
      const notifications = await createNotificationsBulk(tx, {
        tipo: NOTIFICATION_TYPES.aviso,
        ator: viewer.id,
        mensagem: contextOf(created, 'Aviso com imagem'),
        recipients: [...followable],
      });
      if (notifications.length > 0) {
        await tx.notificacao_aviso.createMany({
          data: notifications.map((n) => ({ NOTIFICACAO_idNOTIFICACAO: n.id, AVISO_idAVISO: created.idAVISO })),
        });
      }
      return created;
    });
  } catch (err) {
    await removeNoticeImage(imagem);
    throw err;
  }

  const [notice] = await buildNotices([row], viewer);
  return notice;
}

/**
 * Mural: todos os avisos disponíveis, mais novo primeiro, para qualquer usuário logado.
 * Paginação por cursor (antesDe = id do último aviso já mostrado). Devolve { avisos, temMais }.
 */
export async function listNotices(viewer, { antesDe, limite }) {
  const where = { status: 'DISPONIVEL' };
  if (antesDe) where.idAVISO = { lt: antesDe };

  const rows = await prisma.aviso.findMany({
    where,
    orderBy: { idAVISO: 'desc' },
    take: limite + 1, // um a mais só para saber se há mais páginas
  });

  return { avisos: await buildNotices(rows.slice(0, limite), viewer), temMais: rows.length > limite };
}

/** Um aviso (página individual). */
export async function getNotice(viewer, noticeId) {
  const row = await findAvailableNotice(noticeId);
  const [notice] = await buildNotices([row], viewer);
  return notice;
}

/**
 * Exclusão DEFINITIVA, só pelo administrador que publicou o aviso. Qualquer outra pessoa (inclusive outro
 * administrador) leva 403.
 *
 * Numa transação só: levanta as notificações ligadas ao aviso, apaga o aviso (o banco apaga em cascata
 * a ligação NOTIFICACAO_AVISO) e depois apaga essas notificações, que o banco NÃO apaga sozinho.
 * A imagem é removida do disco depois que a transação deu certo.
 */
export async function deleteNotice(viewer, noticeId) {
  const notice = await findAvailableNotice(noticeId);
  if (notice.ADM_USUARIO_idUSUARIO !== viewer.id || !isAdmin(viewer)) {
    throw new AppError(403, 'NOT_NOTICE_AUTHOR', 'Só o administrador que publicou pode excluir este aviso.');
  }

  await prisma.$transaction(async (tx) => {
    const links = await tx.notificacao_aviso.findMany({
      where: { AVISO_idAVISO: noticeId },
      select: { NOTIFICACAO_idNOTIFICACAO: true },
    });

    // Condicional: só apaga se ainda for do autor. Se já foi apagado em outra aba, count 0.
    const { count } = await tx.aviso.deleteMany({ where: { idAVISO: noticeId, ADM_USUARIO_idUSUARIO: viewer.id } });
    if (count === 0) throw notFound();

    if (links.length > 0) {
      await tx.notificacao.deleteMany({ where: { idNOTIFICACAO: { in: links.map((l) => l.NOTIFICACAO_idNOTIFICACAO) } } });
    }
  });

  await removeNoticeImage(notice.imagem);
  return { excluido: true };
}
