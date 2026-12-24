import { getRuleAdminOverview, publishRule } from '../services/regraComunidade.service.js';
import { validatePublishInput } from '../validators/regraComunidade.validator.js';

// GET /api/admin/regra-comunidade
// Resposta: {
//   versoes: [{ id, texto, data, publicadaPor: { id, nome, sobrenome, username } | null, vigente }],
//   aceites: { aceitaram, total } | null   // alunos ATIVOS; null se ainda não existe regra
// }
export async function overview(req, res) {
  res.json(await getRuleAdminOverview());
}

// POST /api/admin/regra-comunidade   corpo: { texto, baseId }
// Publica uma nova versão e devolve o painel já atualizado (mesmo formato do GET).
export async function publish(req, res) {
  const { texto, baseId } = validatePublishInput(req.body);
  await publishRule({ adminId: req.auth.user.id, texto, baseId });
  res.status(201).json(await getRuleAdminOverview());
}
