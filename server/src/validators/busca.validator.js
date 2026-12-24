import { AppError } from '../utils/AppError.js';

export const USER_SEARCH = {
  qMax: 100, // caracteres da busca inteira
  termosMax: 5, // palavras da busca (cada uma precisa aparecer em nome, sobrenome ou @usuário)
  porPagina: 15,
  paginaMax: 100000,
};

const text = (value) => (typeof value === 'string' ? value : ''); // não-texto (array/objeto da query) vira vazio

/**
 * GET /api/busca/usuarios?q=&pagina=
 * Devolve { termos, pagina } já limpos.
 * - "maria souza" vira ['maria', 'souza']: cada palavra precisa aparecer no nome, no sobrenome ou no @usuário.
 * - O "@" digitado na frente é ignorado: "@maria" e "maria" buscam a mesma coisa.
 * - Busca vazia (ou só "@") dá lista de termos vazia; o serviço responde sem resultados.
 */
export function validateUserSearchQuery(query) {
  const source = query ?? {};
  const q = text(source.q).trim();
  const paginaRaw = text(source.pagina).trim();
  const fields = {};

  if (q.length > USER_SEARCH.qMax) fields.q = `Use no máximo ${USER_SEARCH.qMax} caracteres na busca.`;

  let pagina = 1;
  if (paginaRaw) {
    pagina = /^\d+$/.test(paginaRaw) ? Number(paginaRaw) : 0;
    if (!Number.isSafeInteger(pagina) || pagina < 1 || pagina > USER_SEARCH.paginaMax) fields.pagina = 'Página inválida.';
  }

  if (Object.keys(fields).length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Há campos com dados inválidos. Confira e tente novamente.', fields);
  }

  const termos = q
    .split(/\s+/)
    .map((termo) => termo.replace(/^@+/, ''))
    .filter(Boolean)
    .slice(0, USER_SEARCH.termosMax);
  return { termos, pagina };
}
