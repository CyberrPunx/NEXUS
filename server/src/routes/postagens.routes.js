import { Router } from 'express';
import {
  create,
  createComment,
  like,
  list,
  listComments,
  listLikes,
  remove,
  removeComment,
  save,
  show,
  unlike,
  unsave,
} from '../controllers/postagens.controller.js';
import { requireAuth } from '../middlewares/auth.js';
import { uploadPostImage } from '../middlewares/upload.js';

// Montado em /api/postagens.
const router = Router();

// Tudo aqui exige login (e aluno com regra aceita / não suspenso, como as demais rotas protegidas).
router.use(requireAuth);

router.post('/', uploadPostImage, create);
router.get('/', list);

router.get('/:id', show);
router.delete('/:id', remove); // só o autor (conferido no service)

router.post('/:id/curtir', like);
router.delete('/:id/curtir', unlike);
router.get('/:id/curtidas', listLikes);

router.post('/:id/salvar', save);
router.delete('/:id/salvar', unsave);

router.get('/:id/comentarios', listComments);
router.post('/:id/comentarios', createComment);
router.delete('/:id/comentarios/:comentarioId', removeComment); // só o autor (conferido no service)

export default router;
