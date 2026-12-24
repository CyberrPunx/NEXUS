import { Router } from 'express';
import { deletePhoto, followers, following, putPhoto, show, update } from '../controllers/perfil.controller.js';
import { requireAuth } from '../middlewares/auth.js';
import { uploadProfilePhoto } from '../middlewares/uploadProfilePhoto.js';

// Montado em /api/perfil.
const router = Router();

// Tudo aqui exige login (como as demais rotas protegidas).
router.use(requireAuth);

// Editar vale SEMPRE para quem está logado (não existe "editar o perfil de outra pessoa").
router.patch('/', update);
router.put('/foto', uploadProfilePhoto, putPhoto);
router.delete('/foto', deletePhoto);

// Ler o perfil de qualquer pessoa pelo @usuário.
router.get('/:username', show);
router.get('/:username/seguidores', followers);
router.get('/:username/seguindo', following);

export default router;
