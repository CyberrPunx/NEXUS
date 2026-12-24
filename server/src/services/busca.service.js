import { prisma } from '../lib/prisma.js';
import { visibleImage } from '../utils/accountStatus.js';
import { USER_SEARCH } from '../validators/busca.validator.js';

// Só o que pode ir para o frontend (nunca cpf, senha nem e-mail de outras pessoas).
const PUBLIC_SELECT = {
  idUSUARIO: true,
  nome: true,
  sobrenome: true,
  username: true,
  imagem: true,
  tipo_usuario: true,
  status_conta: true,
};

// Quem pode aparecer: administradores e alunos ATIVOS (mesma regra de usuarios.service.js).
const VISIBLE = {
  status_conta: 'ATIVA', // conta desativada não aparece
  OR: [{ tipo_usuario: 'ADM' }, { tipo_usuario: 'ALUNO', aluno: { is: { status: 'ATIVO' } } }],
};

/**
 * Busca de perfis para o usuário `userId`.
 *
 * - Procura em nome, sobrenome e @usuário. Cada palavra digitada precisa aparecer em algum desses campos.
 * - Mostra administradores e alunos ATIVOS (aluno suspenso não aparece, igual às sugestões de quem seguir).
 * - O próprio usuário fica de fora.
 * - Ordem alfabética (nome, sobrenome, id), 15 por página. Busca 15 + 1 só para saber se há mais.
 * - Cada resultado traz `seguindo` (eu já sigo?). Consulta em lote (sem N+1).
 *
 * Devolve { usuarios, pagina, temMais }.
 */
export async function searchUsers(userId, { termos, pagina }) {
  if (termos.length === 0) return { usuarios: [], pagina, temMais: false };

  const rows = await prisma.usuario.findMany({
    where: {
      AND: [
        VISIBLE,
        { idUSUARIO: { not: userId } },
        ...termos.map((termo) => ({
          OR: [{ nome: { contains: termo } }, { sobrenome: { contains: termo } }, { username: { contains: termo } }],
        })),
      ],
    },
    orderBy: [{ nome: 'asc' }, { sobrenome: 'asc' }, { idUSUARIO: 'asc' }],
    skip: (pagina - 1) * USER_SEARCH.porPagina,
    take: USER_SEARCH.porPagina + 1,
    select: PUBLIC_SELECT,
  });

  const page = rows.slice(0, USER_SEARCH.porPagina);
  const ids = page.map((usuario) => usuario.idUSUARIO);

  const seguidos =
    ids.length === 0
      ? []
      : await prisma.usuario_seguindo.findMany({
          where: { USUARIO_id_seguidor: userId, USUARIO_id_seguido: { in: ids } },
          select: { USUARIO_id_seguido: true },
        });
  const followedIds = new Set(seguidos.map((row) => row.USUARIO_id_seguido));

  return {
    usuarios: page.map((usuario) => ({
      id: usuario.idUSUARIO,
      nome: usuario.nome,
      sobrenome: usuario.sobrenome,
      username: usuario.username,
      imagem: visibleImage(usuario),
      tipo_usuario: usuario.tipo_usuario,
      seguindo: followedIds.has(usuario.idUSUARIO),
    })),
    pagina,
    temMais: rows.length > USER_SEARCH.porPagina,
  };
}
