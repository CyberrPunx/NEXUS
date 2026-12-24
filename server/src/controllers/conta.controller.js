import { clearSessionCookie } from '../lib/session.js';
import * as contaService from '../services/conta.service.js';
import {
  validateAccountDeactivation,
  validateEmailChange,
  validatePasswordChange,
  validateUsernameChange,
} from '../validators/conta.validator.js';

// Todas as rotas daqui exigem sessão (requireAuth) e agem SEMPRE sobre a conta da própria sessão.

// PATCH /api/conta/username -> { user }
export async function changeUsername(req, res) {
  const input = validateUsernameChange(req.body);
  res.json({ user: await contaService.changeUsername(req.auth.user.id, input) });
}

// PATCH /api/conta/email -> { user }
export async function changeEmail(req, res) {
  const input = validateEmailChange(req.body);
  res.json({ user: await contaService.changeEmail(req.auth.user.id, input) });
}

// PATCH /api/conta/senha -> 204
export async function changePassword(req, res) {
  const input = validatePasswordChange(req.body);
  await contaService.changePassword(req.auth.user.id, input);
  res.status(204).end();
}

// POST /api/conta/desativar { senhaAtual } -> 204. Encerra a sessão: a pessoa volta ao Login.
export async function deactivate(req, res) {
  const input = validateAccountDeactivation(req.body);
  await contaService.deactivateOwnAccount(req.auth.user.id, input);
  clearSessionCookie(res);
  res.status(204).end();
}
