import { Router } from 'express';
import { list, reactivate, suspend } from '../controllers/adminAlunos.controller.js';

// Montado em /api/admin/alunos (admin.routes.js já aplica requireAuth + requireAdmin).
const router = Router();

router.get('/', list);
router.post('/:id/suspender', suspend);
router.post('/:id/reativar', reactivate);

export default router;
