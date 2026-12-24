import * as service from '../services/recuperarSenha.service.js';
import { validateResetInput, validateVerifyInput } from '../validators/recuperarSenha.validator.js';

// POST /api/recuperar-senha/verificar  { email, cpf }  -> { token, expiraEmSegundos }
export async function verify(req, res) {
  res.json(await service.verifyIdentity(validateVerifyInput(req.body)));
}

// POST /api/recuperar-senha/redefinir  { token, senha }  -> { redefinida: true }
// Não cria sessão: depois de redefinir, a pessoa entra pelo login normalmente.
export async function reset(req, res) {
  res.json(await service.resetPassword(validateResetInput(req.body)));
}
