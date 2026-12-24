import { apiRequest } from './api.js';
import { ENDPOINTS } from '../config/endpoints.js';

// Conta de quem está logado. O servidor sempre age sobre a conta da SESSÃO (cookie).
//
// Erros (ApiError.code): VALIDATION_ERROR (400, fields), WRONG_PASSWORD (400, fields.senhaAtual),
//   USERNAME_UNCHANGED / EMAIL_UNCHANGED / PASSWORD_UNCHANGED (400),
//   USERNAME_ALREADY_EXISTS / EMAIL_ALREADY_EXISTS (409, fields), UNAUTHENTICATED (401).

// PATCH /api/conta/username -> { user }
export function changeUsername({ username }) {
  return apiRequest(ENDPOINTS.account.username, { method: 'PATCH', body: { username } });
}

// PATCH /api/conta/email -> { user }   (exige a senha atual)
export function changeEmail({ email, senhaAtual }) {
  return apiRequest(ENDPOINTS.account.email, { method: 'PATCH', body: { email, senhaAtual } });
}

// PATCH /api/conta/senha -> 204   (exige a senha atual; "confirmar senha" NÃO é enviado)
export function changePassword({ senhaAtual, novaSenha }) {
  return apiRequest(ENDPOINTS.account.password, { method: 'PATCH', body: { senhaAtual, novaSenha } });
}

// POST /api/conta/desativar -> 204   (exige a senha atual; o servidor encerra a sessão)
// Erros extras: WRONG_PASSWORD (400, fields.senhaAtual), ADMIN_CANNOT_DEACTIVATE_SELF (403), TOO_MANY_ATTEMPTS (429).
export function deactivateAccount({ senhaAtual }) {
  return apiRequest(ENDPOINTS.account.deactivate, { method: 'POST', body: { senhaAtual } });
}

// Traduz o erro do backend para a tela: { message (aviso geral), fieldErrors ({ campo: mensagem }) }.
export function parseAccountError(error) {
  return {
    message: error?.data?.error?.message ?? error?.message ?? 'Ocorreu um erro inesperado.',
    fieldErrors: error?.data?.error?.fields ?? {},
  };
}
