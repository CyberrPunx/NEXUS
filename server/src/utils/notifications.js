// Funções de apoio para criar e apagar notificações. Todas recebem o cliente da TRANSAÇÃO (`tx`):
// a notificação sempre nasce e morre na mesma transação do fato que a causou (curtir, comentar,
// seguir, postar, publicar aviso), então nunca sobra notificação sem o fato nem fato sem notificação.
//
// O banco guarda cada notificação em DUAS partes: a linha de NOTIFICACAO (tipo, data, mensagem, quem recebe,
// quem fez) e uma linha "ligação" numa tabela própria do tipo (NOTIFICACAO_CURTIDA, _COMENTARIO, _POSTAGEM,
// _SEGUIDOR ou _AVISO) que aponta para o fato. As ligações somem em cascata quando o fato some, mas a linha de
// NOTIFICACAO NÃO (o banco usa NO ACTION), por isso quem apaga um fato precisa apagar as notificações dele.

export const NOTIFICATION_TYPES = {
  curtida: 'CURTIDA_POST',
  comentario: 'COMENTARIO_POST',
  seguidor: 'NOVO_SEGUIDOR',
  aviso: 'AVISO_POST',
  postagemSeguido: 'POST_USUARIO_SEGUIDO',
};

// Coluna `mensagem` = VARCHAR(250). Guardamos só o "contexto" (título ou trecho); a frase
// "Fulano curtiu sua postagem: ..." é montada na tela.
export const MESSAGE_MAX = 250;
const CONTEXT_MAX = 120;
const BULK_CHUNK = 500;

const clean = (text) => (typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '');

/** Título; sem título, um trecho do texto; sem nenhum dos dois (só imagem), o `imageOnlyLabel`. */
export function contextOf({ titulo, conteudo }, imageOnlyLabel) {
  const text = clean(titulo) || clean(conteudo);
  if (!text) return imageOnlyLabel;
  const chars = Array.from(text);
  return chars.length > CONTEXT_MAX ? `${chars.slice(0, CONTEXT_MAX - 1).join('')}…` : text;
}

/** Uma notificação. Devolve a linha criada (com `idNOTIFICACAO`). */
export function createNotification(tx, { tipo, notificado, ator, mensagem }) {
  return tx.notificacao.create({
    data: {
      tipo,
      data: new Date(),
      mensagem: Array.from(mensagem).slice(0, MESSAGE_MAX).join(''),
      USUARIO_idUSUARIO_NOTIFICADO: notificado,
      USUARIO_idUSUARIO_ATOR: ator,
    },
  });
}

/**
 * Uma notificação IGUAL para várias pessoas (nova postagem de quem se segue, novo aviso).
 * O banco não devolve os ids de um `createMany`, então lemos de volta só o que acabamos de gravar:
 * ids maiores que o maior que existia, deste mesmo tipo, ator, texto e destinatários.
 * Devolve [{ id, notificado }] (uma por destinatário).
 */
export async function createNotificationsBulk(tx, { tipo, ator, mensagem, recipients }) {
  if (recipients.length === 0) return [];
  const text = Array.from(mensagem).slice(0, MESSAGE_MAX).join('');
  const last = await tx.notificacao.findMany({ where: {}, orderBy: { idNOTIFICACAO: 'desc' }, take: 1 });
  const before = last[0]?.idNOTIFICACAO ?? 0;
  const when = new Date();

  const out = [];
  for (let i = 0; i < recipients.length; i += BULK_CHUNK) {
    const chunk = recipients.slice(i, i + BULK_CHUNK);
    await tx.notificacao.createMany({
      data: chunk.map((notificado) => ({
        tipo,
        data: when,
        mensagem: text,
        USUARIO_idUSUARIO_NOTIFICADO: notificado,
        USUARIO_idUSUARIO_ATOR: ator,
      })),
    });
    const rows = await tx.notificacao.findMany({
      where: {
        idNOTIFICACAO: { gt: before },
        tipo,
        USUARIO_idUSUARIO_ATOR: ator,
        mensagem: text,
        USUARIO_idUSUARIO_NOTIFICADO: { in: chunk },
      },
      orderBy: { idNOTIFICACAO: 'asc' },
    });
    for (const row of rows) out.push({ id: row.idNOTIFICACAO, notificado: row.USUARIO_idUSUARIO_NOTIFICADO });
  }
  return out;
}

/** Apaga notificações por id: primeiro as ligações (qualquer tipo), depois as linhas de NOTIFICACAO. */
export async function deleteNotificationsByIds(tx, ids) {
  if (ids.length === 0) return 0;
  const where = { NOTIFICACAO_idNOTIFICACAO: { in: ids } };
  await tx.notificacao_curtida.deleteMany({ where });
  await tx.notificacao_comentario.deleteMany({ where });
  await tx.notificacao_postagem.deleteMany({ where });
  await tx.notificacao_seguidor.deleteMany({ where });
  await tx.notificacao_aviso.deleteMany({ where });
  const { count } = await tx.notificacao.deleteMany({ where: { idNOTIFICACAO: { in: ids } } });
  return count;
}

/**
 * Quem pode receber/aparecer: administradores e alunos ATIVOS, com a conta ATIVA (aluno suspenso e conta
 * desativada não). Devolve um Set de ids. Usado também para esconder notificações de quem desativou a conta.
 */
export async function followableIdsAmong(tx, ids) {
  if (ids.length === 0) return new Set();
  const users = await tx.usuario.findMany({ where: { idUSUARIO: { in: ids } }, select: { idUSUARIO: true, tipo_usuario: true, status_conta: true } });
  const studentIds = users.filter((u) => u.tipo_usuario === 'ALUNO').map((u) => u.idUSUARIO);
  const students = studentIds.length
    ? await tx.aluno.findMany({ where: { USUARIO_idUSUARIO: { in: studentIds } }, select: { USUARIO_idUSUARIO: true, status: true } })
    : [];
  const active = new Set(students.filter((s) => s.status === 'ATIVO').map((s) => s.USUARIO_idUSUARIO));
  return new Set(users.filter((u) => u.status_conta !== 'DESATIVADA' && (u.tipo_usuario === 'ADM' || active.has(u.idUSUARIO))).map((u) => u.idUSUARIO));
}
