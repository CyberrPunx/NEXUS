import { Router } from 'express';
import { searchUsers } from '../controllers/busca.controller.js';
import { requireAuth } from '../middlewares/auth.js';

const router = Router();

// Qualquer pessoa logada (aluno com regra aceita e não suspenso, ou administrador) pode buscar.
router.use(requireAuth);

router.get('/usuarios', searchUsers);

export default router;
