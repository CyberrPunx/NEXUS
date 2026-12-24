import { prisma } from '../lib/prisma.js';
import { MODERATION_HISTORY } from '../validators/adminModeracao.validator.js';

const EXCERPT_MAX = 140;

const nameOf = (user) => (user ? { nome: user.nome, sobrenome: user.sobrenome, username: user.username } : null);

function excerpt(post) {
  const text = (post?.titulo || post?.conteudo || '').replace(/\s+/g, ' ').trim();
  if (!text) return null;
  return text.length > EXCERPT_MAX ? `${text.slice(0, EXCERPT_MAX).trimEnd()}…` : text;
}

// Mais recente primeiro; empate de data resolvido pelo id (igual ao que o banco faz em cada tabela).
const ORDER_USER = [{ data: 'desc' }, { idMODERAR_USUARIO: 'desc' }];
const ORDER_POST = [{ data: 'desc' }, { idMODERA_POSTAGEM: 'desc' }];

const compareNewestFirst = (a, b) =>
  b.data - a.data || b.id - a.id || (a.tipo < b.tipo ? -1 : a.tipo > b.tipo ? 1 : 0);

/**
 * Histórico de moderação: tudo o que os administradores fizeram (suspender e reativar), de alunos e de
 * postagens, do mais recente para o mais antigo, 20 por página.
 * Resposta: { registros, total, pagina, porPagina, totalPaginas }.
 *
 * Cada registro: { chave, tipo: 'ALUNO'|'POSTAGEM', acao: 'SUSPENDER'|'REATIVAR', data, justificativa,
 *   por: { nome, sobrenome, username } | null,
 *   alvo: ALUNO -> { id, nome, sobrenome, username } | null
 *         POSTAGEM -> { id, trecho, autor: { nome, sobrenome, username } | null } }
 *
 * Só lê colunas simples e busca nomes/trechos em consultas à parte (poucas consultas por página).
 * Não devolve e-mail, cpf nem senha de ninguém.
 */
export async function listModerationHistory({ tipo, acao, pagina }) {
  const per = MODERATION_HISTORY.porPagina;
  const skip = (pagina - 1) * per;
  const wantUsers = tipo !== 'POSTAGEM';
  const wantPosts = tipo !== 'ALUNO';
  const where = acao ? { acao } : {};
  // Visão única: o próprio banco pagina. Visão "Todos": lê as (skip + 20) mais recentes de cada tabela e intercala.
  const single = !(wantUsers && wantPosts);
  const readSkip = single ? skip : 0;
  const readTake = single ? per : skip + per;

  const [userCount, postCount, userRows, postRows] = await Promise.all([
    wantUsers ? prisma.moderar_usuario.count({ where }) : 0,
    wantPosts ? prisma.modera_postagem.count({ where }) : 0,
    wantUsers
      ? prisma.moderar_usuario.findMany({
          where,
          orderBy: ORDER_USER,
          skip: readSkip,
          take: readTake,
          select: { idMODERAR_USUARIO: true, acao: true, data: true, justificativa: true, ADM_USUARIO_idUSUARIO: true, ALUNO_USUARIO_idUSUARIO: true },
        })
      : [],
    wantPosts
      ? prisma.modera_postagem.findMany({
          where,
          orderBy: ORDER_POST,
          skip: readSkip,
          take: readTake,
          select: { idMODERA_POSTAGEM: true, acao: true, data: true, justificativa: true, ADM_USUARIO_idUSUARIO: true, POSTAGEM_idPOSTAGEM: true },
        })
      : [],
  ]);

  const merged = [
    ...userRows.map((row) => ({ tipo: 'ALUNO', id: row.idMODERAR_USUARIO, row })),
    ...postRows.map((row) => ({ tipo: 'POSTAGEM', id: row.idMODERA_POSTAGEM, row })),
  ].map((entry) => ({ ...entry, data: entry.row.data }));
  merged.sort(compareNewestFirst);
  const pageEntries = single ? merged : merged.slice(skip, skip + per);

  const postIds = [...new Set(pageEntries.filter((e) => e.tipo === 'POSTAGEM').map((e) => e.row.POSTAGEM_idPOSTAGEM))];
  const posts = postIds.length
    ? await prisma.postagem.findMany({
        where: { idPOSTAGEM: { in: postIds } },
        select: { idPOSTAGEM: true, titulo: true, conteudo: true, USUARIO_idUSUARIO: true },
      })
    : [];
  const postById = new Map(posts.map((post) => [post.idPOSTAGEM, post]));

  const userIds = [
    ...new Set(
      pageEntries.flatMap((e) =>
        e.tipo === 'ALUNO'
          ? [e.row.ADM_USUARIO_idUSUARIO, e.row.ALUNO_USUARIO_idUSUARIO]
          : [e.row.ADM_USUARIO_idUSUARIO, postById.get(e.row.POSTAGEM_idPOSTAGEM)?.USUARIO_idUSUARIO].filter((id) => id != null),
      ),
    ),
  ];
  const users = userIds.length
    ? await prisma.usuario.findMany({
        where: { idUSUARIO: { in: userIds } },
        select: { idUSUARIO: true, nome: true, sobrenome: true, username: true },
      })
    : [];
  const userById = new Map(users.map((user) => [user.idUSUARIO, user]));

  const registros = pageEntries.map(({ tipo: kind, id, row }) => {
    const base = {
      chave: `${kind}-${id}`,
      tipo: kind,
      acao: row.acao,
      data: row.data.toISOString(),
      justificativa: row.justificativa,
      por: nameOf(userById.get(row.ADM_USUARIO_idUSUARIO)),
    };
    if (kind === 'ALUNO') {
      const student = userById.get(row.ALUNO_USUARIO_idUSUARIO);
      return { ...base, alvo: student ? { id: row.ALUNO_USUARIO_idUSUARIO, ...nameOf(student) } : null };
    }
    const post = postById.get(row.POSTAGEM_idPOSTAGEM);
    return {
      ...base,
      alvo: { id: row.POSTAGEM_idPOSTAGEM, trecho: excerpt(post), autor: nameOf(post ? userById.get(post.USUARIO_idUSUARIO) : null) },
    };
  });

  const total = userCount + postCount;
  return { registros, total, pagina, porPagina: per, totalPaginas: Math.max(1, Math.ceil(total / per)) };
}
