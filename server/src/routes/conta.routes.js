import { Router } from 'express';
import { changeEmail, changePassword, changeUsername, deactivate } from '../controllers/conta.controller.js';
import { requireAuth } from '../middlewares/auth.js';
import { accountPasswordLimiter } from '../middlewares/rateLimit.js';

const router = Router();

// Dados da conta nunca ficam em cache do navegador.
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// Sessão com acesso completo (aluno que ainda não aceitou a regra não chega aqui).
router.use(requireAuth);

router.patch('/username', changeUsername);
// E-mail e senha pedem a senha atual: limitam tentativas erradas por usuário.
router.patch('/email', accountPasswordLimiter, changeEmail);
router.patch('/senha', accountPasswordLimiter, changePassword);
// Desativar a própria conta também pede a senha atual (mesmo limite de tentativas).
router.post('/desativar', accountPasswordLimiter, deactivate);

export default router;
