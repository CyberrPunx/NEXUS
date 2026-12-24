import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/AppError.js';
import { removeAvatarImage, saveAvatarImage } from '../utils/avatarImage.js';
import { isDeactivated, visibleImage } from '../utils/accountStatus.js';
import { PROFILE_LISTS } from '../validators/perfil.validator.js';

// O "viewer" é quem está logado: { id, tipo } (tipo = 'ADM' ou 'ALUNO'), vindo de req.auth.user.

// Só o que pode ir para o frontend (nunca cpf, senha, data de nascimento nem o e-mail da CONTA).
// O e-mail que aparece no perfil é o de CONTATO, que a própria pessoa escolheu mostrar.
const PUBLIC_SELECT = {
  idUSUARIO: true,
  nome: true,
  sobrenome: true,
  username: true,
  imagem: true,
  tipo_usuario: true,
  status_conta: true,
};
const PROFILE_SELECT = { ...PUBLIC_SELECT, sobre_mim: true, formacao: true };

const toPublicUser = (usuario) => ({
  id: usuario.idUSUARIO,
  nome: usuario.nome,
  sobrenome: usuario.sobrenome,
  username: usuario.username,
  imagem: visibleImage(usuario),
  tipo_usuario: usuario.tipo_usuario,
});

const isAdmin = (viewer) => viewer.tipo === 'ADM';
const notFound = () => new AppError(404, 'USER_NOT_FOUND', 'Usuário não encontrado.');

// ---------------------------------------------------------------------------
// Quem aparece
// ---------------------------------------------------------------------------

/**
 * Dos ids recebidos, devolve (em um Set) os que "aparecem": administradores e alunos ATIVOS, com a conta ATIVA.
 * É a mesma regra das sugestões e da busca (aluno suspenso some das listas e não é seguido).
 * Duas consultas para qualquer quantidade de ids.
 */
async function followableIds(ids) {
  if (ids.length === 0) return new Set();
  const [users, activeStudents] = await Promise.all([
    prisma.usuario.findMany({ where: { idUSUARIO: { in: ids } }, select: { idUSUARIO: true, tipo_usuario: true, status_conta: true } }),
    prisma.aluno.findMany({ where: { USUARIO_idUSUARIO: { in: ids }, status: 'ATIVO' }, select: { USUARIO_idUSUARIO: true } }),
  ]);
  const active = new Set(activeStudents.map((row) => row.USUARIO_idUSUARIO));
  return new Set(
    users.filter((u) => u.status_conta !== 'DESATIVADA' && (u.tipo_usuario === 'ADM' || (u.tipo_usuario === 'ALUNO' && active.has(u.idUSUARIO)))).map((u) => u.idUSUARIO),
  );
}

/**
 * Ids de quem segue `userId` (lado 'seguidores') ou de quem `userId` segue (lado 'seguindo'),
 * do seguimento mais recente para o mais antigo, já sem alunos suspensos.
 * Os totais do perfil e as listas usam esta mesma função, então os números sempre batem com a lista.
 */
async function followIds(userId, side) {
  const mine = side === 'seguidores' ? 'USUARIO_id_seguido' : 'USUARIO_id_seguidor';
  const other = side === 'seguidores' ? 'USUARIO_id_seguidor' : 'USUARIO_id_seguido';
  const rows = await prisma.usuario_seguindo.findMany({
    where: { [mine]: userId },
    orderBy: [{ data: 'desc' }, { [other]: 'desc' }], // a data guarda só segundos: o id desempata
    select: { [other]: true },
  });
  const ids = rows.map((row) => row[other]);
  const allowed = await followableIds(ids);
  return ids.filter((id) => allowed.has(id));
}

/**
 * Acha o dono do perfil pelo @usuário. Perfil de aluno suspenso é "não encontrado" para todos,
 * menos para administradores (e para ele mesmo, que nem consegue entrar). Devolve { row, podeSeguir }.
 */
async function findVisibleUser(viewer, username, select = PUBLIC_SELECT) {
  const row = await prisma.usuario.findUnique({ where: { username }, select });
  if (!row || isDeactivated(row)) throw notFound(); // conta desativada: 404 para todos
  const self = row.idUSUARIO === viewer.id;
  const followable = (await followableIds([row.idUSUARIO])).has(row.idUSUARIO);
  if (!followable && !isAdmin(viewer) && !self) throw notFound();
  return { row, self, podeSeguir: followable && !self };
}

// ---------------------------------------------------------------------------
// Ler perfil
// ---------------------------------------------------------------------------

async function buildProfile(viewer, { row, self, podeSeguir }) {
  const [contato, seguidores, seguindo, postagens, iFollow] = await Promise.all([
    prisma.contato.findFirst({ where: { USUARIO_idUSUARIO: row.idUSUARIO } }),
    followIds(row.idUSUARIO, 'seguidores'),
    followIds(row.idUSUARIO, 'seguindo'),
    prisma.postagem.count({ where: { USUARIO_idUSUARIO: row.idUSUARIO, status: 'DISPONIVEL' } }),
    self
      ? []
      : prisma.usuario_seguindo.findMany({
          where: { USUARIO_id_seguidor: viewer.id, USUARIO_id_seguido: row.idUSUARIO },
          select: { USUARIO_id_seguido: true },
        }),
  ]);

  const links = contato
    ? await prisma.link.findMany({ where: { CONTATO_idCONTATO: contato.idCONTATO }, orderBy: [{ idLINK: 'asc' }] })
    : [];

  return {
    ...toPublicUser(row),
    sobreMim: row.sobre_mim ?? null,
    formacao: row.formacao ?? null,
    contato: {
      email: contato?.email ?? null,
      telefone: contato?.telefone ?? null,
      links: links.map((link) => ({ id: link.idLINK, titulo: link.titulo_url, url: link.url })),
    },
    totais: { seguidores: seguidores.length, seguindo: seguindo.length, postagens },
    ehEu: self,
    podeSeguir,
    euSigo: iFollow.length > 0,
  };
}

/** GET /api/perfil/:username -> perfil completo, com totais e o que é específico de quem está vendo. */
export async function getProfile(viewer, username) {
  const found = await findVisibleUser(viewer, username, PROFILE_SELECT);
  return buildProfile(viewer, found);
}

/**
 * GET /api/perfil/:username/seguidores  e  /seguindo
 * Lista paginada (20 por página). Cada pessoa traz `euSigo` e `ehEu`, para o botão Seguir/Seguindo da lista.
 * Devolve { usuarios, pagina, temMais }.
 */
export async function listFollows(viewer, username, side, { pagina }) {
  const { row } = await findVisibleUser(viewer, username);
  const all = await followIds(row.idUSUARIO, side);
  const start = (pagina - 1) * PROFILE_LISTS.porPagina;
  const pageIds = all.slice(start, start + PROFILE_LISTS.porPagina);
  if (pageIds.length === 0) return { usuarios: [], pagina, temMais: false };

  const [users, mine] = await Promise.all([
    prisma.usuario.findMany({ where: { idUSUARIO: { in: pageIds } }, select: PUBLIC_SELECT }),
    prisma.usuario_seguindo.findMany({
      where: { USUARIO_id_seguidor: viewer.id, USUARIO_id_seguido: { in: pageIds } },
      select: { USUARIO_id_seguido: true },
    }),
  ]);
  const byId = new Map(users.map((u) => [u.idUSUARIO, u]));
  const followed = new Set(mine.map((m) => m.USUARIO_id_seguido));

  return {
    usuarios: pageIds
      .filter((id) => byId.has(id))
      .map((id) => ({ ...toPublicUser(byId.get(id)), euSigo: followed.has(id), ehEu: id === viewer.id })),
    pagina,
    temMais: start + PROFILE_LISTS.porPagina < all.length,
  };
}

// ---------------------------------------------------------------------------
// Editar o próprio perfil
// ---------------------------------------------------------------------------

/**
 * PATCH /api/perfil. Altera só o que veio. Tudo na mesma transação: ou a seção inteira é salva
 * (dados, contato e links) ou nada muda. Os links são trocados em bloco (apaga e recria).
 * Devolve o perfil atualizado.
 */
export async function updateProfile(viewer, { usuario, contato }) {
  try {
    await prisma.$transaction(async (tx) => {
      if (Object.keys(usuario).length > 0) {
        await tx.usuario.updateMany({ where: { idUSUARIO: viewer.id }, data: usuario });
      }
      if (contato) {
        const { links, ...scalars } = contato;
        let row = await tx.contato.findFirst({ where: { USUARIO_idUSUARIO: viewer.id } });
        if (!row) {
          row = await tx.contato.create({
            data: { email: scalars.email ?? null, telefone: scalars.telefone ?? null, USUARIO_idUSUARIO: viewer.id },
          });
        } else if (Object.keys(scalars).length > 0) {
          await tx.contato.updateMany({ where: { idCONTATO: row.idCONTATO }, data: scalars });
        }
        if (links) {
          await tx.link.deleteMany({ where: { CONTATO_idCONTATO: row.idCONTATO } });
          for (const link of links) {
            await tx.link.create({ data: { titulo_url: link.titulo, url: link.url, CONTATO_idCONTATO: row.idCONTATO } });
          }
        }
      }
    });
  } catch (err) {
    // P2002 = duas gravações do contato ao mesmo tempo (cada pessoa só tem uma linha de contato).
    if (err?.code === 'P2002') throw new AppError(409, 'CONFLICT', 'Não foi possível salvar agora. Tente novamente.');
    throw err;
  }

  const me = await prisma.usuario.findUnique({ where: { idUSUARIO: viewer.id }, select: { username: true } });
  return getProfile(viewer, me.username);
}

// ---------------------------------------------------------------------------
// Foto
// ---------------------------------------------------------------------------

/**
 * PUT /api/perfil/foto. Grava a nova foto; só depois de o banco aceitar apaga a antiga.
 * Se o banco falhar, a foto nova é removida: nunca sobra arquivo sem dono.
 */
export async function changePhoto(viewer, file) {
  if (!file) {
    const message = 'Escolha uma imagem.';
    throw new AppError(400, 'VALIDATION_ERROR', message, { imagem: message });
  }
  const imagem = await saveAvatarImage(file);
  let old;
  try {
    old = (await prisma.usuario.findUnique({ where: { idUSUARIO: viewer.id }, select: { imagem: true } }))?.imagem;
    await prisma.usuario.updateMany({ where: { idUSUARIO: viewer.id }, data: { imagem } });
  } catch (err) {
    await removeAvatarImage(imagem);
    throw err;
  }
  await removeAvatarImage(old);
  return { imagem };
}

/** DELETE /api/perfil/foto. Volta para a foto padrão (ícone). Idempotente. */
export async function removePhoto(viewer) {
  const row = await prisma.usuario.findUnique({ where: { idUSUARIO: viewer.id }, select: { imagem: true } });
  await prisma.usuario.updateMany({ where: { idUSUARIO: viewer.id }, data: { imagem: null } });
  await removeAvatarImage(row?.imagem);
  return { imagem: null };
}
