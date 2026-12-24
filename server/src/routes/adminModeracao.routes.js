import { Router } from 'express';
import { list } from '../controllers/adminModeracao.controller.js';

// Montado em /api/admin/moderacao (admin.routes.js já aplica requireAuth + requireAdmin).
const router = Router();

router.get('/', list);

export default router;
