import { Router } from 'express';
import { requirePrimaryAdmin } from '../middlewares/requirePrimaryAdmin.js';
import { create, deactivate, list, reactivate } from '../controllers/adminAdministradores.controller.js';

const router = Router();

// A autenticação e a checagem de administrador já foram feitas em admin.routes.js.

// GET  /api/admin/administradores   lista os administradores
router.get('/', list);

// POST /api/admin/administradores   cadastra um novo administrador
router.post('/', create);

// Só o administrador principal (menor id) desativa e reativa os demais.
router.post('/:id/desativar', requirePrimaryAdmin, deactivate);
router.post('/:id/reativar', requirePrimaryAdmin, reactivate);

export default router;
