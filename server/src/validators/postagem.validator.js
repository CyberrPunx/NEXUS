import { AppError } from '../utils/AppError.js';

// Limites iguais aos das colunas do banco (VARCHAR) e do frontend.
export const POST = {
  tituloMax: 200, // postagem.titulo VARCHAR(200)
  conteudoMax: 800, // postagem.conteudo VARCHAR(800)
};
export const COMMENT = { max: 300 }; // comentario.comentario VARCHAR(300)
export const FEED = { limiteDefault: 10, limiteMax: 30 };
export const COMMENTS = { limiteDefault: 20, limiteMax: 50 };
export const LIKES = { porPagina: 30, paginaMax: 100000 };

const ABAS = ['recentes', 'seguindo', 'salvos'];
const text = (value) => (typeof value === 'string' ? value : ''); // não-texto vira vazio
const normalize = (value) => text(value).replace(/\r\n?/g, '\n').trim();
// O banco conta caracteres (um emoji = 1); length do JavaScript conta 2. Usamos a contagem do banco.
const chars = (value) => [...value].length;

function validation(fields) {
  return new AppError(400, 'VALIDATION_ERROR', 'Há campos com dados inválidos. Confira e tente novamente.', fields);
}

/** Id da URL (/:id). O que não for inteiro positivo é "postagem não encontrada". */
export function validatePostId(raw) {
  const value = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : 0;
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new AppError(404, 'POST_NOT_FOUND', 'Postagem não encontrada.');
  }
  return value;
}

/** Id do comentário da URL (/:comentarioId). Inválido = "comentário não encontrado". */
export function validateCommentId(raw) {
  const value = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : 0;
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new AppError(404, 'COMMENT_NOT_FOUND', 'Comentário não encontrado.');
  }
  return value;
}

/**
 * Corpo de "nova postagem": { titulo?, conteudo? } + se veio imagem.
 * Regra: precisa de TEXTO ou IMAGEM; título sozinho não publica.
 * Texto em branco vira null (o banco guarda NULL, não "").
 */
export function validatePostInput(body, hasImage) {
  const titulo = normalize(body?.titulo);
  const conteudo = normalize(body?.conteudo);
  const fields = {};

  if (chars(titulo) > POST.tituloMax) fields.titulo = `O título deve ter no máximo ${POST.tituloMax} caracteres.`;
  if (chars(conteudo) > POST.conteudoMax) fields.conteudo = `O texto deve ter no máximo ${POST.conteudoMax} caracteres.`;

  if (!conteudo && !hasImage && !fields.conteudo) {
    fields.conteudo = titulo
      ? 'Um título sozinho não pode ser publicado. Escreva um texto ou adicione uma imagem.'
      : 'Escreva um texto ou adicione uma imagem para publicar.';
  }

  if (Object.keys(fields).length > 0) throw validation(fields);
  return { titulo: titulo || null, conteudo: conteudo || null };
}

/** Corpo de "comentar": { comentario }. */
export function validateCommentInput(body) {
  const comentario = normalize(body?.comentario);
  let message = '';

  if (!comentario) message = 'Escreva um comentário.';
  else if (chars(comentario) > COMMENT.max) message = `O comentário deve ter no máximo ${COMMENT.max} caracteres.`;

  if (message) throw validation({ comentario: message });
  return { comentario };
}

// Inteiro positivo opcional de um parâmetro da URL (?antesDe=, ?limite=).
function optionalPositiveInt(raw, field, fields) {
  const value = text(raw).trim();
  if (!value) return undefined;
  const number = /^\d+$/.test(value) ? Number(value) : 0;
  if (!Number.isSafeInteger(number) || number < 1) {
    fields[field] = 'Valor inválido.';
    return undefined;
  }
  return number;
}

/**
 * GET /api/postagens?aba=recentes|seguindo|salvos&autor=<username>&antesDe=<id>&limite=10
 * Devolve { aba, autor, antesDe, limite }. `autor` tem prioridade sobre `aba`.
 */
export function validateFeedQuery(query) {
  const source = query ?? {};
  const fields = {};

  const abaRaw = text(source.aba).trim().toLowerCase();
  if (abaRaw && !ABAS.includes(abaRaw)) fields.aba = 'Aba inválida.';

  const autor = text(source.autor).trim();
  if (autor.length > 30) fields.autor = 'Usuário inválido.';

  const antesDe = optionalPositiveInt(source.antesDe, 'antesDe', fields);
  const limiteRaw = optionalPositiveInt(source.limite, 'limite', fields);

  if (Object.keys(fields).length > 0) throw validation(fields);
  return {
    aba: abaRaw || 'recentes',
    autor: autor || null,
    antesDe,
    limite: Math.min(limiteRaw ?? FEED.limiteDefault, FEED.limiteMax),
  };
}

/** GET /api/postagens/:id/comentarios?antesDe=<id>&limite=20 */
export function validateCommentsQuery(query) {
  const source = query ?? {};
  const fields = {};
  const antesDe = optionalPositiveInt(source.antesDe, 'antesDe', fields);
  const limiteRaw = optionalPositiveInt(source.limite, 'limite', fields);
  if (Object.keys(fields).length > 0) throw validation(fields);
  return { antesDe, limite: Math.min(limiteRaw ?? COMMENTS.limiteDefault, COMMENTS.limiteMax) };
}

/** GET /api/postagens/:id/curtidas?pagina=1 */
export function validateLikesQuery(query) {
  const raw = text(query?.pagina).trim();
  if (!raw) return { pagina: 1 };
  const pagina = /^\d+$/.test(raw) ? Number(raw) : 0;
  if (!Number.isSafeInteger(pagina) || pagina < 1 || pagina > LIKES.paginaMax) {
    throw validation({ pagina: 'Página inválida.' });
  }
  return { pagina };
}

export const SUSPENDED_POSTS = {
  porPagina: 20,
  paginaMax: 100000,
};

/**
 * GET /api/admin/postagens?pagina=1  (lista de postagens suspensas)
 * Devolve { pagina } já limpo. Qualquer coisa que não seja inteiro positivo é erro 400.
 */
export function validateSuspendedPostsQuery(query) {
  const raw = typeof query?.pagina === 'string' ? query.pagina.trim() : '';
  let pagina = 1;
  if (raw) {
    pagina = /^\d+$/.test(raw) ? Number(raw) : 0;
    if (!Number.isSafeInteger(pagina) || pagina < 1 || pagina > SUSPENDED_POSTS.paginaMax) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Há campos com dados inválidos. Confira e tente novamente.', {
        pagina: 'Página inválida.',
      });
    }
  }
  return { pagina };
}
