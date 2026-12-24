import { Router } from 'express';
import { requireAuth } from '../middlewares/auth.js';
import { requireAdmin } from '../middlewares/requireAdmin.js';
import adminAdministradoresRoutes from './adminAdministradores.routes.js';
import adminAlunosRoutes from './adminAlunos.routes.js';
import adminPostagensRoutes from './adminPostagens.routes.js';
import adminModeracaoRoutes from './adminModeracao.routes.js';
import adminRegraComunidadeRoutes from './adminRegraComunidade.routes.js';

const router = Router();

router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

// A proteção fica AQUI, na porta de entrada de /api/admin: toda rota de administração,
// inclusive as que ainda vamos criar (administradores, alunos...), já nasce protegida.
// 1) requireAuth: sessão válida conferida no banco;  2) requireAdmin: o perfil é ADM.
router.use(requireAuth, requireAdmin);

router.use('/administradores', adminAdministradoresRoutes);
router.use('/alunos', adminAlunosRoutes);
router.use('/postagens', adminPostagensRoutes);
router.use('/regra-comunidade', adminRegraComunidadeRoutes);
router.use('/moderacao', adminModeracaoRoutes);

export default router;
