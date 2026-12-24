import { apiRequest } from './api.js';
import { ENDPOINTS } from '../config/endpoints.js';

/**
 * Regra vigente: GET /api/regra-comunidade/atual
 * Sucesso (200): { regra: { id, texto, data } | null, aceiteEm: <data ISO> | null }
 * (aceiteEm só existe para aluno; administrador não aceita regra.)
 */
export function getCurrentRule() {
  return apiRequest(ENDPOINTS.communityRule.current);
}

/**
 * Painel do administrador: GET /api/admin/regra-comunidade
 * Sucesso (200): {
 *   versoes: [{ id, texto, data, publicadaPor: { id, nome, sobrenome, username } | null, vigente }],
 *   aceites: { aceitaram, total } | null
 * }
 * A primeira versão da lista é a vigente.
 */
export function getRuleAdminOverview() {
  return apiRequest(ENDPOINTS.admin.communityRule);
}

/**
 * Publica uma NOVA VERSÃO: POST /api/admin/regra-comunidade
 * - texto: o texto da nova versão.
 * - baseId: id da versão vigente que o administrador estava vendo (null se não existia nenhuma).
 * Sucesso (201): o painel atualizado (mesmo formato de getRuleAdminOverview).
 * Erros: 400 VALIDATION_ERROR (fields.texto), 409 RULE_OUTDATED, 409 RULE_UNCHANGED.
 */
export function publishRule({ texto, baseId }) {
  return apiRequest(ENDPOINTS.admin.communityRule, { method: 'POST', body: { texto, baseId } });
}

/** Mensagem de erro para mostrar na tela (mesmo formato do restante da API). */
export function getErrorMessage(error) {
  return error?.data?.error?.message ?? error?.message ?? 'Ocorreu um erro inesperado.';
}

/** Erros por campo, quando o servidor devolve (ex.: { texto: 'A regra deve ter...' }). */
export function getFieldErrors(error) {
  return error?.data?.error?.fields ?? {};
}
