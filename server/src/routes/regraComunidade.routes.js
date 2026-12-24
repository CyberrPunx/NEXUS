import { Router } from 'express';
import { accept, getCurrent } from '../controllers/regraComunidade.controller.js';
import { requireAuth, requireSession } from '../middlewares/auth.js';

const router = Router();

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// GET /api/regra-comunidade/atual  (acesso completo: aluno que já aceitou, ou administrador)
router.get('/atual', requireAuth, getCurrent);

// POST /api/regra-comunidade/aceite
router.post('/aceite', requireSession, accept);

export default router;