import { apiRequest } from './api.js';
import { ENDPOINTS } from '../config/endpoints.js';

// Comunicação com o backend de autenticação.
// A sessão vive num cookie httpOnly definido pelo servidor: o frontend NUNCA lê nem guarda o token.
//
// Formato de sucesso de login, /me e aceite: { user, regraPendente }
//   user: { id, nome, sobrenome, email, imagem, tipo_usuario }  (tipo_usuario: 'ADM' | 'ALUNO')
//   regraPendente: null (acesso liberado) ou { id, texto, data } (aluno precisa aceitar)
//
// Erros (ApiError.code): INVALID_CREDENTIALS (401), ACCOUNT_SUSPENDED (403),
//   COMMUNITY_RULE_UNAVAILABLE (503), ACCOUNT_UNAVAILABLE (403), TOO_MANY_ATTEMPTS (429),
//   UNAUTHENTICATED (401), RULE_OUTDATED (409), VALIDATION_ERROR (400),
//   ACCOUNT_DEACTIVATED (403, aluno: pode reativar), ADMIN_ACCOUNT_DEACTIVATED (403, administrador:
//   só o administrador principal reativa), ACCOUNT_NOT_DEACTIVATED (409, na reativação).

export function login({ email, senha }) {
  return apiRequest(ENDPOINTS.auth.login, { method: 'POST', body: { email, senha } });
}

export function logout() {
  return apiRequest(ENDPOINTS.auth.logout, { method: 'POST' });
}

// Aluno com conta desativada: reativa e já entra (mesma resposta do login: { user, regraPendente }).
// Confere e-mail e senha de novo; se o aluno também estiver suspenso, a conta é reativada mas o servidor
// responde ACCOUNT_SUSPENDED.
export function reactivateAccount({ email, senha }) {
  return apiRequest(ENDPOINTS.auth.reactivate, { method: 'POST', body: { email, senha } });
}

// Quem está logado (restaura a sessão ao recarregar a página).
export function getMe() {
  return apiRequest(ENDPOINTS.auth.me);
}

// Grava o aceite da regra atual. O servidor só libera o acesso depois de gravar.
export function acceptRule(regraId) {
  return apiRequest(ENDPOINTS.communityRule.accept, { method: 'POST', body: { regraId } });
}