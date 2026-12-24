import { Router } from 'express';
import { clear, list, remove, summary } from '../controllers/notificacoes.controller.js';
import { requireAuth } from '../middlewares/auth.js';

// Montado em /api/notificacoes. Cada pessoa só enxerga e apaga as próprias notificações.
const router = Router();

router.use(requireAuth);

router.get('/', list);
router.get('/resumo', summary); // para o sino do menu
router.delete('/', clear); // "Limpar tudo"
router.delete('/:id', remove);

export default router;
