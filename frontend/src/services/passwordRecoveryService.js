import { apiRequest } from './api.js';
import { ENDPOINTS } from '../config/endpoints.js';

// Recuperação de senha (rotas públicas).
//
// Etapa 1: POST /api/recuperar-senha/verificar  { email, cpf }  (cpf só com dígitos)
//   Sucesso (200): { token, expiraEmSegundos }. O `token` é um código de USO ÚNICO e vale poucos minutos;
//   a tela o guarda só em memória (nunca na URL nem no armazenamento do navegador).
//   Erros: 400 VALIDATION_ERROR (fields.email | cpf); 400 RECOVERY_VERIFICATION_FAILED (mensagem única para
//   "e-mail sem conta" e "CPF não confere": nunca revela se a conta existe); 429 TOO_MANY_ATTEMPTS.
// Etapa 2: POST /api/recuperar-senha/redefinir  { token, senha }
//   Sucesso (200): { redefinida: true } (não cria sessão: a pessoa entra pelo login).
//   Erros: 400 VALIDATION_ERROR (fields.senha); 400 RESET_TOKEN_INVALID (expirou ou já foi usado);
//   429 TOO_MANY_ATTEMPTS.

export function verifyIdentity({ email, cpf }) {
  return apiRequest(ENDPOINTS.passwordRecovery.verify, { method: 'POST', body: { email, cpf } });
}

export function resetPassword({ token, senha }) {
  return apiRequest(ENDPOINTS.passwordRecovery.reset, { method: 'POST', body: { token, senha } });
}

export function parseRecoveryError(error) {
  return {
    message: error?.data?.error?.message ?? error?.message ?? 'Ocorreu um erro inesperado.',
    code: error?.data?.error?.code ?? error?.code ?? null,
    fieldErrors: error?.data?.error?.fields ?? {},
  };
}
