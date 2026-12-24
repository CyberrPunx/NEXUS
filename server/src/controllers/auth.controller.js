import { createSessionToken, clearSessionCookie, setSessionCookie } from '../lib/session.js';
import * as authService from '../services/auth.service.js';
import { toPublicRule } from '../services/regraComunidade.service.js';
import { ACCESS } from '../utils/access.js';
import { validateLoginInput } from '../validators/auth.validator.js';

// POST /api/auth/login
// Sucesso: { user, regraPendente } (regraPendente é null quando o acesso está liberado).
// A sessão vai num cookie httpOnly; o token NUNCA aparece no corpo da resposta.
export async function login(req, res) {
  const credentials = validateLoginInput(req.body);
  const result = await authService.login(credentials);

  setSessionCookie(res, createSessionToken(result.user.id));
  res.json(result);
}

// POST /api/auth/reativar  { email, senha }
// Aluno com conta desativada: reativa e já entra (mesma resposta e mesmo cookie do login).
export async function reactivate(req, res) {
  const credentials = validateLoginInput(req.body);
  const result = await authService.reactivateAccount(credentials);

  setSessionCookie(res, createSessionToken(result.user.id));
  res.json(result);
}

// POST /api/auth/logout: apaga o cookie (pode ser chamado mesmo sem sessão).
export function logout(req, res) {
  clearSessionCookie(res);
  res.status(204).end();
}

// GET /api/auth/me: quem está logado e se falta aceitar a regra (restaura a sessão ao recarregar a página).
export function me(req, res) {
  const { user, access, regra } = req.auth;
  res.json({
    user,
    regraPendente: access === ACCESS.RULE_PENDING ? toPublicRule(regra) : null,
  });
}