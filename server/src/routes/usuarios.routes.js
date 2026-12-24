import { Router } from 'express';
import { follow, listSuggestions, unfollow } from '../controllers/usuarios.controller.js';
import { requireAuth } from '../middlewares/auth.js';

const router = Router();

// Tudo aqui exige login (e aluno com regra aceita / não suspenso, como as demais rotas protegidas).
router.use(requireAuth);

// A rota fixa vem ANTES das rotas com :id.
router.get('/sugestoes', listSuggestions);
router.post('/:id/seguir', follow);
router.delete('/:id/seguir', unfollow);

export default router;
