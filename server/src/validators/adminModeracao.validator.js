import { AppError } from '../utils/AppError.js';

export const MODERATION_HISTORY = {
  porPagina: 20,
  paginaMax: 100000,
  // Com "Todos" os registros de alunos e de postagens são intercalados por data; para isso o servidor
  // lê (página × 20) linhas de cada tabela. Por isso, nessa visão, só as primeiras páginas existem.
  paginaMaxTodos: 100,
};

const TIPOS = ['ALUNO', 'POSTAGEM'];
const ACOES = ['SUSPENDER', 'REATIVAR'];
const text = (value) => (typeof value === 'string' ? value : ''); // não-texto (array/objeto da query) vira vazio

/**
 * GET /api/admin/moderacao?tipo=&acao=&pagina=
 * Devolve { tipo, acao, pagina } já limpos. '' = todos.
 */
export function validateHistoryQuery(query) {
  const source = query ?? {};
  const tipo = text(source.tipo).trim().toUpperCase();
  const acao = text(source.acao).trim().toUpperCase();
  const paginaRaw = text(source.pagina).trim();
  const fields = {};

  if (tipo && !TIPOS.includes(tipo)) fields.tipo = 'Tipo inválido.';
  if (acao && !ACOES.includes(acao)) fields.acao = 'Ação inválida.';

  let pagina = 1;
  if (paginaRaw) {
    pagina = /^\d+$/.test(paginaRaw) ? Number(paginaRaw) : 0;
    if (!Number.isSafeInteger(pagina) || pagina < 1 || pagina > MODERATION_HISTORY.paginaMax) fields.pagina = 'Página inválida.';
  }
  if (!fields.pagina && !tipo && pagina > MODERATION_HISTORY.paginaMaxTodos) {
    fields.pagina = 'Para ver registros mais antigos, filtre por Alunos ou por Postagens.';
  }

  if (Object.keys(fields).length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Há campos com dados inválidos. Confira e tente novamente.', fields);
  }
  return { tipo, acao, pagina };
}
