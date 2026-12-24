import { Router } from 'express';
import { create } from '../controllers/alunos.controller.js';
import { uploadAvatar } from '../middlewares/upload.js';

const router = Router();

// POST /api/alunos : cadastro de aluno (multipart/form-data, imagem opcional)
router.post('/', uploadAvatar, create);

export default router;