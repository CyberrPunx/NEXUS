import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/AppError.js';
import { isDeactivated, visibleImage } from '../utils/accountStatus.js';
import { STUDENT_LIST } from '../validators/adminAlunos.validator.js';

// Última linha de MODERAR_USUARIO do aluno: se ele está SUSPENSO, é a suspensão atual
// (cada suspensão e cada reativação grava uma linha, com a coluna `acao`; a mais recente é a última ação).
const STUDENT_SELECT = {
  idUSUARIO: true,
  nome: true,
  sobrenome: true,
  username: true,
  email: true,
  imagem: true,
  status_conta: true,
  aluno: {
    select: {
      status: true,
      moderar_usuario: {
        orderBy: [{ data: 'desc' }, { idMODERAR_USUARIO: 'desc' }],
        take: 1,
        select: {
          data: true,
          justificativa: true,
          adm: { select: { usuario: { select: { nome: true, sobrenome: true, username: true } } } },
        },
      },
    },
  },
};

// Só o que pode ir para o frontend (nunca cpf, senha nem hashes).
function toStudent(usuario) {
  const status = usuario.aluno.status;
  const last = usuario.aluno.moderar_usuario[0] ?? null;
  const by = last?.adm?.usuario ?? null;

  return {
    id: usuario.idUSUARIO,
    nome: usuario.nome,
    sobrenome: usuario.sobrenome,
    username: usuario.username,
    email: usuario.email,
    imagem: visibleImage(usuario),
    status,
    desativada: isDeactivated(usuario), // o aluno desativou a própria conta (a suspensão é outra coisa)
    // Só existe para aluno suspenso: quando, por quem e por quê.
    suspensao:
      status === 'SUSPENSO' && last
        ? {
            data: last.data,
            justificativa: last.justificativa,
            por: by ? { nome: by.nome, sobrenome: by.sobrenome, username: by.username } : null,
          }
        : null,
  };
}

const notFoundError = () => new AppError(404, 'STUDENT_NOT_FOUND', 'Aluno não encontrado.');

/**
 * Lista SÓ alunos (administradores nunca aparecem), em ordem alfabética, 20 por página.
 * Resposta: { alunos, total, pagina, porPagina, totalPaginas }
 */
export async function listStudents({ termos, status, pagina }) {
  // Filtro "DESATIVADA" olha o estado da CONTA; ATIVO/SUSPENSO olham a situação do aluno.
  const byAccount = status === 'DESATIVADA';
  const where = {
    tipo_usuario: 'ALUNO',
    aluno: status && !byAccount ? { is: { status } } : { isNot: null },
    ...(byAccount ? { status_conta: 'DESATIVADA' } : {}),
    AND: termos.map((termo) => ({
      OR: [
        { nome: { contains: termo } },
        { sobrenome: { contains: termo } },
        { username: { contains: termo } },
        { email: { contains: termo } },
      ],
    })),
  };

  const [total, rows] = await Promise.all([
    prisma.usuario.count({ where }),
    prisma.usuario.findMany({
      where,
      orderBy: [{ nome: 'asc' }, { sobrenome: 'asc' }, { idUSUARIO: 'asc' }],
      skip: (pagina - 1) * STUDENT_LIST.porPagina,
      take: STUDENT_LIST.porPagina,
      select: STUDENT_SELECT,
    }),
  ]);

  return {
    alunos: rows.map(toStudent),
    total,
    pagina,
    porPagina: STUDENT_LIST.porPagina,
    totalPaginas: Math.max(1, Math.ceil(total / STUDENT_LIST.porPagina)),
  };
}

async function getStudent(alunoId) {
  const usuario = await prisma.usuario.findUnique({ where: { idUSUARIO: alunoId }, select: STUDENT_SELECT });
  if (!usuario?.aluno) throw notFoundError();
  return toStudent(usuario);
}

/**
 * Muda o status do aluno E grava a linha de moderação na MESMA transação:
 * ou os dois acontecem, ou nenhum (não existe suspensão sem justificativa registrada).
 * O UPDATE só vale se o status ainda for o esperado, então dois administradores agindo
 * ao mesmo tempo não gravam duas moderações para a mesma mudança.
 */
async function changeStatus({ adminId, alunoId, justificativa, from, to }) {
  await prisma.$transaction(async (tx) => {
    const result = await tx.aluno.updateMany({
      where: { USUARIO_idUSUARIO: alunoId, status: from },
      data: { status: to },
    });

    if (result.count === 0) {
      const aluno = await tx.aluno.findUnique({ where: { USUARIO_idUSUARIO: alunoId }, select: { status: true } });
      if (!aluno) throw notFoundError();
      throw to === 'SUSPENSO'
        ? new AppError(409, 'STUDENT_ALREADY_SUSPENDED', 'Este aluno já está suspenso.')
        : new AppError(409, 'STUDENT_ALREADY_ACTIVE', 'Este aluno já está ativo.');
    }

    await tx.moderar_usuario.create({
      data: {
        acao: to === 'SUSPENSO' ? 'SUSPENDER' : 'REATIVAR', // o que o administrador fez (coluna criada na etapa 5)
        justificativa,
        data: new Date(),
        ADM_USUARIO_idUSUARIO: adminId,
        ALUNO_USUARIO_idUSUARIO: alunoId,
      },
    });
  });

  return getStudent(alunoId);
}

/** Suspende um aluno ATIVO. Devolve o aluno atualizado. */
export const suspendStudent = ({ adminId, alunoId, justificativa }) =>
  changeStatus({ adminId, alunoId, justificativa, from: 'ATIVO', to: 'SUSPENSO' });

/** Reativa um aluno SUSPENSO. Devolve o aluno atualizado. */
export const reactivateStudent = ({ adminId, alunoId, justificativa }) =>
  changeStatus({ adminId, alunoId, justificativa, from: 'SUSPENSO', to: 'ATIVO' });
