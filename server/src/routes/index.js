import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import adminRoutes from './admin.routes.js';
import alunosRoutes from './alunos.routes.js';
import authRoutes from './auth.routes.js';
import avisosRoutes from './avisos.routes.js';
import buscaRoutes from './busca.routes.js';
import contaRoutes from './conta.routes.js';
import notificacoesRoutes from './notificacoes.routes.js';
import perfilRoutes from './perfil.routes.js';
import postagensRoutes from './postagens.routes.js';
import recuperarSenhaRoutes from './recuperarSenha.routes.js';
import regraComunidadeRoutes from './regraComunidade.routes.js';
import usuariosRoutes from './usuarios.routes.js';

const router = Router();

router.use('/usuarios', usuariosRoutes);

// GET /api/health: confere se a API e o banco estão respondendo.
router.get('/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`; // consulta mínima ao MySQL
    res.json({ status: 'ok', database: 'ok' });
  } catch (err) {
    console.error('Falha ao acessar o banco:', err);
    // Sem detalhes na resposta; o motivo aparece no console do servidor.
    res.status(503).json({ status: 'error', database: 'error' });
  }
});

router.use('/alunos', alunosRoutes);
router.use('/auth', authRoutes);
router.use('/avisos', avisosRoutes); // Mural de Avisos: ler (todos), publicar e excluir (administradores)
router.use('/busca', buscaRoutes); // busca de perfis (campo de busca e página Buscar)
router.use('/conta', contaRoutes); // trocar nome de usuário, e-mail e senha de quem está logado
router.use('/perfil', perfilRoutes); // perfil: ler (todos), editar dados, contato e foto (o próprio)
router.use('/notificacoes', notificacoesRoutes); // página de Notificações: listar, excluir uma, limpar tudo
router.use('/postagens', postagensRoutes); // criar, listar, curtir, salvar, comentar e excluir postagens
router.use('/recuperar-senha', recuperarSenhaRoutes); // recuperar senha (público): verificar e-mail + CPF e redefinir
router.use('/regra-comunidade', regraComunidadeRoutes);
router.use('/admin', adminRoutes); // área de Administração: só administradores (ver admin.routes.js)

export default router;