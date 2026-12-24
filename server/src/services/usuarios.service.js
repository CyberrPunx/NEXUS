import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/AppError.js';
import { visibleImage } from '../utils/accountStatus.js';
import { NOTIFICATION_TYPES, createNotification, deleteNotificationsByIds } from '../utils/notifications.js';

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

const toPublicUser = (usuario) => ({
    id: usuario.idUSUARIO,
    nome: usuario.nome,
    sobrenome: usuario.sobrenome,
    username: usuario.username,
    imagem: visibleImage(usuario),
    tipo_usuario: usuario.tipo_usuario,
});

// Quem pode aparecer nas sugestões e ser seguido: administradores e alunos ATIVOS, com a conta ATIVA
// (aluno suspenso e conta desativada não aparecem nem podem ser seguidos).
const FOLLOWABLE = {
    status_conta: 'ATIVA',
    OR: [{ tipo_usuario: 'ADM' }, { tipo_usuario: 'ALUNO', aluno: { is: { status: 'ATIVO' } } }],
};

/**
 * Sugestões de quem seguir para o usuário `userId`.
 *
 * Fica de fora: o próprio usuário, quem ele já segue e alunos suspensos.
 * Ordem: do cadastro mais novo para o mais antigo.
 *
 * Paginação por "cursor" (beforeId = id do último usuário já mostrado):
 * não repete nem pula ninguém, mesmo que a pessoa siga alguém entre uma página e outra
 * (com "offset" isso aconteceria, porque a lista encolhe a cada follow).
 *
 * Devolve { usuarios, temMais }. Busca limit + 1 só para saber se há mais.
 */
export async function listSuggestions(userId, { limit, beforeId }) {
    const rows = await prisma.usuario.findMany({
        where: {
            AND: [
                FOLLOWABLE,
                { idUSUARIO: beforeId ? { not: userId, lt: beforeId } : { not: userId } },
                // nenhuma linha em usuario_seguindo em que EU seja o seguidor deste usuário
                {
                    usuario_seguindo_usuario_seguindo_USUARIO_id_seguidoTousuario: {
                        none: { USUARIO_id_seguidor: userId },
                    },
                },
            ],
        },
        orderBy: { idUSUARIO: 'desc' },
        take: limit + 1,
        select: PUBLIC_SELECT,
    });

    return {
        usuarios: rows.slice(0, limit).map(toPublicUser),
        temMais: rows.length > limit,
    };
}

/**
 * Seguir. Idempotente: seguir quem já se segue não dá erro (continua seguindo).
 * - Não pode seguir a si mesmo (o banco não impede; a regra fica aqui).
 * - O alvo precisa existir e ser seguível (administrador ou aluno ativo).
 */
export async function followUser(followerId, targetId) {
    if (followerId === targetId) {
        throw new AppError(400, 'CANNOT_FOLLOW_SELF', 'Você não pode seguir a si mesmo.');
    }

    const target = await prisma.usuario.findFirst({
        where: { AND: [{ idUSUARIO: targetId }, FOLLOWABLE] },
        select: { idUSUARIO: true },
    });
    if (!target) throw new AppError(404, 'USER_NOT_FOUND', 'Usuário não encontrado.');

    try {
        // Seguir e a notificação "começou a seguir você" nascem juntos. Se já seguia (P2002), a transação
        // é desfeita e nada é duplicado.
        await prisma.$transaction(async (tx) => {
            await tx.usuario_seguindo.create({
                data: { USUARIO_id_seguidor: followerId, USUARIO_id_seguido: targetId, data: new Date() },
            });
            const n = await createNotification(tx, {
                tipo: NOTIFICATION_TYPES.seguidor,
                notificado: targetId,
                ator: followerId,
                mensagem: 'começou a seguir você',
            });
            await tx.notificacao_seguidor.create({
                data: {
                    NOTIFICACAO_idNOTIFICACAO: n.idNOTIFICACAO,
                    USUARIO_SEGUINDO_USUARIO_id_seguidor: followerId,
                    USUARIO_SEGUINDO_USUARIO_id_seguido: targetId,
                },
            });
        });
    } catch (err) {
        // P2002 = a dupla seguidor + seguido já existe (a chave primária impede repetir).
        // Cobre também dois cliques ao mesmo tempo. Resultado final é o mesmo: está seguindo.
        if (err?.code !== 'P2002') throw err;
    }

    return { seguindo: true };
}

/**
 * Deixar de seguir. Idempotente: se já não seguia, também dá certo.
 * Apaga também a notificação de "novo seguidor" que esse seguir gerou.
 */
export async function unfollowUser(followerId, targetId) {
    // Deixar de seguir apaga também a notificação "começou a seguir você" (o banco só apaga a "ligação" dela;
    // a notificação ficaria órfã e seguir de novo geraria uma segunda).
    await prisma.$transaction(async (tx) => {
        const links = await tx.notificacao_seguidor.findMany({
            where: { USUARIO_SEGUINDO_USUARIO_id_seguidor: followerId, USUARIO_SEGUINDO_USUARIO_id_seguido: targetId },
            select: { NOTIFICACAO_idNOTIFICACAO: true },
        });
        await tx.usuario_seguindo.deleteMany({
            where: { USUARIO_id_seguidor: followerId, USUARIO_id_seguido: targetId },
        });
        await deleteNotificationsByIds(tx, links.map((l) => l.NOTIFICACAO_idNOTIFICACAO));
    });
    return { seguindo: false };
}
