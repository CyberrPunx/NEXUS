import { acceptCurrentRule, getCurrentRuleForUser } from '../services/regraComunidade.service.js';
import { AppError } from '../utils/AppError.js';
import { validateAceiteInput } from '../validators/auth.validator.js';

// POST /api/regra-comunidade/aceite   corpo: { regraId }
// Grava o aceite do aluno logado. Depois disso o servidor passa a liberar as rotas protegidas.
export async function accept(req, res) {
  const { user } = req.auth;

  if (user.tipo_usuario !== 'ALUNO') {
    throw new AppError(403, 'FORBIDDEN', 'Somente alunos aceitam a regra da comunidade.');
  }

  const { regraId } = validateAceiteInput(req.body);
  await acceptCurrentRule(user.id, regraId);

  res.json({ user, regraPendente: null });
}

// GET /api/regra-comunidade/atual
// A regra vigente (para reler em Configurações) e, para aluno, quando ele aceitou.
// Resposta: { regra: { id, texto, data } | null, aceiteEm: <data> | null }
export async function getCurrent(req, res) {
  res.json(await getCurrentRuleForUser(req.auth.user));
}