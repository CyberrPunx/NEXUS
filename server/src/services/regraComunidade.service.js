import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/AppError.js';
import { ACCESS, accessError } from '../utils/access.js';

// A regra ATUAL é a mais recente (data mais nova; em empate, o maior id).
// Quando o administrador cadastra uma regra nova, a anterior vira histórico
// e os alunos precisam aceitar a nova.
export function getCurrentRule() {
  return prisma.regra_comunidade.findFirst({
    orderBy: [{ data: 'desc' }, { idREGRA_COMUNIDADE: 'desc' }],
    select: { idREGRA_COMUNIDADE: true, texto_regra: true, data: true },
  });
}

// O aluno já aceitou esta regra?
export async function hasAcceptedRule(alunoId, regraId) {
  const row = await prisma.aceita_regra.findFirst({
    where: {
      ALUNO_USUARIO_idUSUARIO: alunoId,
      REGRA_COMUNIDADE_idREGRA_COMUNIDADE: regraId,
    },
    select: { data: true },
  });
  return row !== null;
}

// Formato enviado ao frontend
export const toPublicRule = (regra) => ({
  id: regra.idREGRA_COMUNIDADE,
  texto: regra.texto_regra,
  data: regra.data,
});

/**
 * Registra o aceite da regra ATUAL pelo aluno.
 * - Só vale para a regra atual: se o administrador publicou uma nova enquanto o aluno
 *   lia a antiga, responde 409 e o frontend busca a regra nova.
 * - Idempotente: aceitar duas vezes (ex.: clique duplo) não dá erro.
 */
export async function acceptCurrentRule(alunoId, regraId) {
  const current = await getCurrentRule();
  if (!current) throw accessError(ACCESS.NO_RULE);

  if (current.idREGRA_COMUNIDADE !== regraId) {
    throw new AppError(
      409,
      'RULE_OUTDATED',
      'A regra da comunidade foi atualizada. Leia a nova versão para continuar.',
    );
  }

  if (await hasAcceptedRule(alunoId, regraId)) return;

  try {
    await prisma.aceita_regra.create({
      data: {
        REGRA_COMUNIDADE_idREGRA_COMUNIDADE: regraId,
        ALUNO_USUARIO_idUSUARIO: alunoId,
        data: new Date(),
      },
    });
  } catch (err) {
    // P2002: dois cliques ao mesmo tempo; o aceite já foi gravado pelo outro. Tudo certo.
    if (err?.code !== 'P2002') throw err;
  }
}

// ---------------------------------------------------------------------------
// Configurações: leitura da regra (todos) e publicação de nova versão (administrador)
// ---------------------------------------------------------------------------

// Quantas versões o histórico devolve (a regra muda raramente; isto é só um teto de segurança).
const HISTORY_LIMIT = 50;

// Mais recente primeiro: a MESMA ordem de getCurrentRule(), então a primeira é a vigente.
const NEWEST_FIRST = [{ data: 'desc' }, { idREGRA_COMUNIDADE: 'desc' }];

// Quem publicou: só nome e @usuario (nunca e-mail, CPF ou senha).
const VERSION_SELECT = {
  idREGRA_COMUNIDADE: true,
  texto_regra: true,
  data: true,
  adm: {
    select: {
      usuario: { select: { idUSUARIO: true, nome: true, sobrenome: true, username: true } },
    },
  },
};

const toPublicAuthor = (adm) => {
  const autor = adm?.usuario;
  if (!autor) return null;
  return { id: autor.idUSUARIO, nome: autor.nome, sobrenome: autor.sobrenome, username: autor.username };
};

const toAdminVersion = (regra, vigente) => ({
  id: regra.idREGRA_COMUNIDADE,
  texto: regra.texto_regra,
  data: regra.data,
  publicadaPor: toPublicAuthor(regra.adm),
  vigente,
});

// Para quem está logado: a regra vigente e, se for aluno, quando ele aceitou.
// Administrador não aceita regra (fica de fora, de propósito), então aceiteEm é null.
export async function getCurrentRuleForUser(user) {
  const regra = await getCurrentRule();
  if (!regra) return { regra: null, aceiteEm: null };

  let aceiteEm = null;
  if (user.tipo_usuario === 'ALUNO') {
    const aceite = await prisma.aceita_regra.findFirst({
      where: {
        ALUNO_USUARIO_idUSUARIO: user.id,
        REGRA_COMUNIDADE_idREGRA_COMUNIDADE: regra.idREGRA_COMUNIDADE,
      },
      select: { data: true },
    });
    aceiteEm = aceite?.data ?? null;
  }

  return { regra: toPublicRule(regra), aceiteEm };
}

/**
 * Painel do administrador: versões (a mais recente primeiro, com a vigente marcada)
 * e quantos alunos ATIVOS já aceitaram a vigente.
 */
export async function getRuleAdminOverview() {
  const rows = await prisma.regra_comunidade.findMany({
    orderBy: NEWEST_FIRST,
    take: HISTORY_LIMIT,
    select: VERSION_SELECT,
  });

  const versoes = rows.map((regra, index) => toAdminVersion(regra, index === 0));

  let aceites = null;
  if (rows.length > 0) {
    const [aceitaram, total] = await Promise.all([
      prisma.aceita_regra.count({
        where: {
          REGRA_COMUNIDADE_idREGRA_COMUNIDADE: rows[0].idREGRA_COMUNIDADE,
          aluno: { is: { status: 'ATIVO' } }, // alunos suspensos não entram na conta
        },
      }),
      prisma.aluno.count({ where: { status: 'ATIVO' } }),
    ]);
    aceites = { aceitaram, total };
  }

  return { versoes, aceites };
}

/**
 * Publica uma NOVA VERSÃO da regra. Nunca altera uma versão antiga:
 * o aceite de cada aluno vale para o texto que ele realmente leu.
 * Como a regra atual é sempre a mais recente, todos os alunos passam a precisar aceitar de novo.
 *
 * - baseId: a versão que o administrador estava vendo (null = ainda não havia nenhuma).
 *   Se não for mais a vigente, outro administrador publicou no meio-tempo: 409.
 * - texto igual ao vigente: 409 (forçaria todos a aceitar o mesmo texto de novo, à toa).
 * - texto já deve chegar limpo (veja normalizeRuleText).
 */
export async function publishRule({ adminId, texto, baseId }) {
  const atual = await getCurrentRule();

  if ((atual?.idREGRA_COMUNIDADE ?? null) !== baseId) {
    throw new AppError(
      409,
      'RULE_OUTDATED',
      'Outra versão da regra foi publicada enquanto você editava. Confira a versão vigente antes de publicar.',
    );
  }

  if (atual && atual.texto_regra.replace(/\r\n?/g, '\n').trim() === texto) {
    throw new AppError(
      409,
      'RULE_UNCHANGED',
      'O texto é igual ao da regra vigente. Altere o texto antes de publicar.',
    );
  }

  const nova = await prisma.regra_comunidade.create({
    data: { texto_regra: texto, data: new Date(), ADM_USUARIO_idUSUARIO: adminId },
    select: VERSION_SELECT,
  });

  return toAdminVersion(nova, true);
}