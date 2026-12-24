import { Router } from 'express';
import { overview, publish } from '../controllers/adminRegraComunidade.controller.js';

const router = Router();

// A autenticação e a checagem de administrador já foram feitas em admin.routes.js.

// GET  /api/admin/regra-comunidade   versões (histórico) e quantos alunos aceitaram a vigente
router.get('/', overview);

// POST /api/admin/regra-comunidade   publica uma NOVA versão   corpo: { texto, baseId }
router.post('/', publish);

export default router;
