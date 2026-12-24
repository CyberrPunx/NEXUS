import { Router } from 'express';
import { reset, verify } from '../controllers/recuperarSenha.controller.js';
import {
  recoveryResetLimiter,
  recoveryVerifyEmailLimiter,
  recoveryVerifyIpLimiter,
} from '../middlewares/recoveryLimiters.js';

// Montado em /api/recuperar-senha. Rotas PÚBLICAS (a pessoa não consegue entrar): a proteção
// é o CPF + limites de tentativa na verificação e o código de uso único na redefinição.
const router = Router();

// Nada daqui deve ficar em cache do navegador (o código de redefinição trafega aqui).
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

router.post('/verificar', recoveryVerifyIpLimiter, recoveryVerifyEmailLimiter, verify);
router.post('/redefinir', recoveryResetLimiter, reset);

export default router;
