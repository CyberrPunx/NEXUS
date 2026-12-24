import { Router } from 'express';
import { create, list, remove, show } from '../controllers/avisos.controller.js';
import { requireAuth } from '../middlewares/auth.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import { uploadNoticeImage } from '../middlewares/uploadNotice.js';

// Montado em /api/avisos.
const router = Router();

// Tudo aqui exige login (como as demais rotas protegidas).
router.use(requireAuth);

router.get('/', list); // qualquer usuário logado lê o mural
router.get('/:id', show);

// Publicar exige administrador ANTES de receber o arquivo (requireAdmin vem antes do upload).
router.post('/', requireAdmin, uploadNoticeImage, create);
// Excluir: só o administrador que publicou (o service confere o autor).
router.delete('/:id', requireAdmin, remove);

export default router;
