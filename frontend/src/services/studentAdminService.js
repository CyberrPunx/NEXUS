import { apiRequest } from './api.js';
import { ENDPOINTS } from '../config/endpoints.js';

// Administração > Alunos (o servidor só responde para administradores).
//
// Aluno: { id, nome, sobrenome, username, email, imagem, status: 'ATIVO' | 'SUSPENSO',
//          suspensao: { data, justificativa, por: { nome, sobrenome, username } | null } | null }
// (suspensao só existe quando o aluno está suspenso)

/**
 * GET /api/admin/alunos?busca=&status=&pagina=
 * Sucesso (200): { alunos, total, pagina, porPagina, totalPaginas }
 * Erros: 400 VALIDATION_ERROR, 403 FORBIDDEN (não é administrador).
 */
export function listStudents({ busca = '', status = '', pagina = 1 } = {}) {
  const params = new URLSearchParams();
  if (busca) params.set('busca', busca);
  if (status) params.set('status', status);
  if (pagina > 1) params.set('pagina', String(pagina));
  const query = params.toString();
  return apiRequest(query ? `${ENDPOINTS.admin.students}?${query}` : ENDPOINTS.admin.students);
}

/**
 * POST /api/admin/alunos/:id/suspender   corpo: { justificativa }
 * Sucesso (200): { aluno } já atualizado.
 * Erros: 400 VALIDATION_ERROR (fields.justificativa), 404 STUDENT_NOT_FOUND,
 *        409 STUDENT_ALREADY_SUSPENDED (outro administrador agiu antes).
 */
export function suspendStudent(id, { justificativa }) {
  return apiRequest(ENDPOINTS.admin.suspendStudent(id), { method: 'POST', body: { justificativa } });
}

/**
 * POST /api/admin/alunos/:id/reativar   corpo: { justificativa }
 * Sucesso (200): { aluno } já atualizado. Erros: iguais, com 409 STUDENT_ALREADY_ACTIVE.
 */
export function reactivateStudent(id, { justificativa }) {
  return apiRequest(ENDPOINTS.admin.reactivateStudent(id), { method: 'POST', body: { justificativa } });
}

/** Traduz o erro do backend para a tela: { message, code, fieldErrors }. */
export function parseStudentError(error) {
  return {
    message: error?.data?.error?.message ?? error?.message ?? 'Ocorreu um erro inesperado.',
    code: error?.data?.error?.code ?? error?.code ?? null,
    fieldErrors: error?.data?.error?.fields ?? {},
  };
}
