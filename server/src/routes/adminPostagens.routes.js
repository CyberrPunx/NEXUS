import { Router } from 'express';
import { listSuspended, reactivate, suspend } from '../controllers/adminPostagens.controller.js';

// Montado em /api/admin/postagens (admin.routes.js já aplica requireAuth + requireAdmin).
const router = Router();

router.get('/', listSuspended);
router.post('/:id/suspender', suspend);
router.post('/:id/reativar', reactivate);

export default router;
