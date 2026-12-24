import { AppError } from '../utils/AppError.js';

export const STUDENT_LIST = {
  buscaMax: 100, // caracteres da busca inteira
  termosMax: 5, // palavras da busca (cada uma precisa aparecer em nome, sobrenome, usuário ou e-mail)
  porPagina: 20,
  paginaMax: 100000,
};

export const MODERATION = {
  justificativaMin: 10, // evita "ok" ou "teste": a justificativa fica no histórico
  justificativaMax: 1000,
  justificativaMaxBytes: 4000, // acentos e emojis ocupam mais de 1 byte; corpo da requisição é limitado a 10 KB
};

const STATUS = ['ATIVO', 'SUSPENSO', 'DESATIVADA'];
const text = (value) => (typeof value === 'string' ? value : ''); // não-texto (array/objeto da query) vira vazio

function validation(fields) {
  return new AppError(400, 'VALIDATION_ERROR', 'Há campos com dados inválidos. Confira e tente novamente.', fields);
}

/**
 * GET /api/admin/alunos?busca=&status=&pagina=
 * Devolve { termos, status, pagina } já limpos. status '' = todos.
 */
export function validateStudentListQuery(query) {
  const source = query ?? {};
  const busca = text(source.busca).trim();
  const status = text(source.status).trim().toUpperCase();
  const paginaRaw = text(source.pagina).trim();
  const fields = {};

  if (busca.length > STUDENT_LIST.buscaMax) fields.busca = `Use no máximo ${STUDENT_LIST.buscaMax} caracteres na busca.`;
  if (status && !STATUS.includes(status)) fields.status = 'Situação inválida.';

  let pagina = 1;
  if (paginaRaw) {
    pagina = /^\d+$/.test(paginaRaw) ? Number(paginaRaw) : 0;
    if (!Number.isSafeInteger(pagina) || pagina < 1 || pagina > STUDENT_LIST.paginaMax) fields.pagina = 'Página inválida.';
  }

  if (Object.keys(fields).length > 0) throw validation(fields);

  // Cada palavra precisa aparecer em algum dos campos (ex.: "maria souza" acha Maria Souza).
  const termos = busca ? busca.split(/\s+/).slice(0, STUDENT_LIST.termosMax) : [];
  return { termos, status, pagina };
}

/** Id da URL (/:id). Qualquer coisa que não seja inteiro positivo é "aluno não encontrado". */
export function validateStudentId(raw) {
  const value = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : 0;
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new AppError(404, 'STUDENT_NOT_FOUND', 'Aluno não encontrado.');
  }
  return value;
}

/** Corpo de suspender/reativar: { justificativa }. Quebras de linha do Windows viram \n. */
export function validateModerationInput(body) {
  const justificativa = text(body?.justificativa).replace(/\r\n?/g, '\n').trim();
  let message = '';

  if (!justificativa) message = 'Escreva a justificativa.';
  else if (justificativa.length < MODERATION.justificativaMin)
    message = `A justificativa deve ter no mínimo ${MODERATION.justificativaMin} caracteres.`;
  else if (justificativa.length > MODERATION.justificativaMax)
    message = `A justificativa deve ter no máximo ${MODERATION.justificativaMax} caracteres.`;
  else if (Buffer.byteLength(justificativa, 'utf8') > MODERATION.justificativaMaxBytes)
    message = 'A justificativa é grande demais. Reduza o tamanho (muitos emojis ou símbolos ocupam mais espaço).';

  if (message) throw validation({ justificativa: message });
  return { justificativa };
}
