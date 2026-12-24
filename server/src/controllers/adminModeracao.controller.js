import * as service from '../services/adminModeracao.service.js';
import { validateHistoryQuery } from '../validators/adminModeracao.validator.js';

// GET /api/admin/moderacao?tipo=ALUNO|POSTAGEM&acao=SUSPENDER|REATIVAR&pagina=1
// Resposta: { registros, total, pagina, porPagina, totalPaginas }  (veja o serviço para o formato de cada registro)
export async function list(req, res) {
  res.json(await service.listModerationHistory(validateHistoryQuery(req.query)));
}
