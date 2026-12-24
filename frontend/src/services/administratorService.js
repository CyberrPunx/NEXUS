import { apiRequest } from './api.js';
import { ENDPOINTS } from '../config/endpoints.js';

/**
 * Lista de administradores: GET /api/admin/administradores
 * Sucesso (200): {
 *   administradores: [{ id, nome, sobrenome, username, email, imagem, desativada, principal }],
 *   podeGerenciarStatus   // true só para o administrador principal (o de menor id)
 * }
 */
export function listAdministrators() {
  return apiRequest(ENDPOINTS.admin.administrators);
}

/**
 * Cadastra um administrador: POST /api/admin/administradores (JSON).
 *
 * - `cpf` (só dígitos) e `senha` vão em texto puro pelo HTTPS; o backend grava o HASH Argon2.
 * - `tipo_usuario` NÃO é enviado: o backend define 'ADM'.
 * - `confirmarSenha` NÃO é enviado: é checagem só da interface.
 *
 * Sucesso (201): { administrador: { id, nome, sobrenome, username, email, imagem } }
 * Erros: 400 VALIDATION_ERROR (fields por campo), 409 EMAIL_ALREADY_EXISTS /
 * USERNAME_ALREADY_EXISTS (fields.email e/ou fields.username), 409 REGISTRATION_NOT_POSSIBLE
 * (CPF já cadastrado: mensagem genérica, sem fields), 403 se não for administrador.
 */
export function createAdministrator({ nome, sobrenome, username, cpf, data_nascimento, email, senha }) {
  return apiRequest(ENDPOINTS.admin.administrators, {
    method: 'POST',
    body: { nome, sobrenome, username, cpf, data_nascimento, email, senha },
  });
}

/**
 * Desativa um administrador: POST /api/admin/administradores/:id/desativar (sem corpo).
 * Só o administrador principal pode. Repetir o pedido não dá erro.
 * Sucesso (200): { administrador } já atualizado.
 * Erros: 403 PRIMARY_ADMIN_REQUIRED (quem pediu não é o principal), 403 PRIMARY_ADMIN_PROTECTED
 * (o alvo é o principal), 404 ADMIN_NOT_FOUND.
 */
export function deactivateAdministrator(id) {
  return apiRequest(ENDPOINTS.admin.deactivateAdministrator(id), { method: 'POST' });
}

/** Reativa um administrador: POST /api/admin/administradores/:id/reativar. Mesmas regras e erros. */
export function reactivateAdministrator(id) {
  return apiRequest(ENDPOINTS.admin.reactivateAdministrator(id), { method: 'POST' });
}

/**
 * Traduz o erro do backend para a tela (mesmo formato do cadastro de aluno):
 *   message: texto geral acima do botão
 *   code: código do erro (ex.: PRIMARY_ADMIN_REQUIRED)
 *   fieldErrors: { nomeDoCampo: 'mensagem' }
 */
export function parseAdministratorError(error) {
  return {
    message: error?.data?.error?.message ?? error?.message ?? 'Ocorreu um erro inesperado.',
    code: error?.data?.error?.code ?? error?.code ?? null,
    fieldErrors: error?.data?.error?.fields ?? {},
  };
}
