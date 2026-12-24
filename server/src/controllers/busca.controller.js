import * as service from '../services/busca.service.js';
import { validateUserSearchQuery } from '../validators/busca.validator.js';

// GET /api/busca/usuarios?q=maria&pagina=1
// Resposta: { usuarios: [{ id, nome, sobrenome, username, imagem, tipo_usuario, seguindo }], pagina, temMais }
export async function searchUsers(req, res) {
  res.json(await service.searchUsers(req.auth.user.id, validateUserSearchQuery(req.query)));
}
