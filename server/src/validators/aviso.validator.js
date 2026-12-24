import { AppError } from '../utils/AppError.js';

// Limites: o título segue a coluna do banco (aviso.titulo VARCHAR(250)); o texto é TEXT no banco,
// então o limite de 2000 caracteres é uma escolha do projeto (as postagens têm 800).
export const NOTICE = {
  tituloMax: 250,
  conteudoMax: 2000,
};
export const NOTICES_FEED = { limiteDefault: 10, limiteMax: 30 };

const text = (value) => (typeof value === 'string' ? value : ''); // não-texto vira vazio
const normalize = (value) => text(value).replace(/\r\n?/g, '\n').trim();
// O banco conta caracteres (um emoji = 1); length do JavaScript conta 2. Usamos a contagem do banco.
const chars = (value) => [...value].length;

function validation(fields) {
  return new AppError(400, 'VALIDATION_ERROR', 'Há campos com dados inválidos. Confira e tente novamente.', fields);
}

/** Id da URL (/:id). O que não for inteiro positivo é "aviso não encontrado". */
export function validateNoticeId(raw) {
  const value = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : 0;
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new AppError(404, 'NOTICE_NOT_FOUND', 'Aviso não encontrado.');
  }
  return value;
}

/**
 * Corpo de "novo aviso": { titulo?, conteudo? } + se veio imagem.
 * Mesma regra das postagens: precisa de TEXTO ou IMAGEM; título sozinho não publica.
 * Texto em branco vira null (o banco guarda NULL, não "").
 */
export function validateNoticeInput(body, hasImage) {
  const titulo = normalize(body?.titulo);
  const conteudo = normalize(body?.conteudo);
  const fields = {};

  if (chars(titulo) > NOTICE.tituloMax) fields.titulo = `O título deve ter no máximo ${NOTICE.tituloMax} caracteres.`;
  if (chars(conteudo) > NOTICE.conteudoMax) fields.conteudo = `O texto deve ter no máximo ${NOTICE.conteudoMax} caracteres.`;

  if (!conteudo && !hasImage && !fields.conteudo) {
    fields.conteudo = titulo
      ? 'Um título sozinho não pode ser publicado. Escreva um texto ou adicione uma imagem.'
      : 'Escreva um texto ou adicione uma imagem para publicar.';
  }

  if (Object.keys(fields).length > 0) throw validation(fields);
  return { titulo: titulo || null, conteudo: conteudo || null };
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

/** GET /api/avisos?antesDe=<id>&limite=10 -> { antesDe, limite } já limpo. */
export function validateNoticesQuery(query) {
  const source = query ?? {};
  const fields = {};
  const antesDe = optionalPositiveInt(source.antesDe, 'antesDe', fields);
  const limiteRaw = optionalPositiveInt(source.limite, 'limite', fields);
  if (Object.keys(fields).length > 0) throw validation(fields);
  return { antesDe, limite: Math.min(limiteRaw ?? NOTICES_FEED.limiteDefault, NOTICES_FEED.limiteMax) };
}
