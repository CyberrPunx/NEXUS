import { apiRequest } from './api.js';
import { ENDPOINTS } from '../config/endpoints.js';

/**
 * Busca de perfis: GET /api/busca/usuarios?q=&pagina=
 *
 * Procura em nome, sobrenome e @usuário (várias palavras: todas precisam aparecer).
 * Mostra administradores e alunos ativos (aluno suspenso não aparece); a própria pessoa fica de fora.
 * 15 por página, em ordem alfabética.
 *
 * Sucesso (200):
 *   { usuarios: [{ id, nome, sobrenome, username, imagem, tipo_usuario, seguindo }],
 *     pagina: number, temMais: boolean }
 *   - seguindo: a pessoa logada já segue este perfil.
 */
export function searchUsers({ q, pagina = 1 }) {
  const params = new URLSearchParams({ q, pagina: String(pagina) });
  return apiRequest(`${ENDPOINTS.search.users}?${params.toString()}`);
}
