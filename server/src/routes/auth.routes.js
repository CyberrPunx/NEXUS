import { Router } from 'express';
import { login, logout, me, reactivate } from '../controllers/auth.controller.js';
import { requireSession } from '../middlewares/auth.js';
import { loginLimiter } from '../middlewares/rateLimit.js';

const router = Router();

// Respostas de autenticação nunca devem ficar em cache do navegador.
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.post('/login', loginLimiter, login);
// Reativar também confere senha: divide o limite de tentativas do login.
router.post('/reativar', loginLimiter, reactivate);
router.post('/logout', logout);
router.get('/me', requireSession, me);

export default router;