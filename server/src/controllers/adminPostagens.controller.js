import * as service from '../services/adminPostagens.service.js';
import { validateModerationInput } from '../validators/adminAlunos.validator.js';
import { validatePostId, validateSuspendedPostsQuery } from '../validators/postagem.validator.js';

// GET /api/admin/postagens?pagina=1  -> { postagens, total, pagina, porPagina, totalPaginas }  (só suspensas)
export async function listSuspended(req, res) {
  res.json(await service.listSuspendedPosts(validateSuspendedPostsQuery(req.query)));
}

// POST /api/admin/postagens/:id/suspender   corpo: { justificativa }  -> { postagem: { id, status } }
// A justificativa segue a mesma regra da suspensão de aluno (10 a 1000 caracteres).
export async function suspend(req, res) {
  const postId = validatePostId(req.params.id);
  const { justificativa } = validateModerationInput(req.body);
  const postagem = await service.suspendPost({ adminId: req.auth.user.id, postId, justificativa });
  res.json({ postagem });
}

// POST /api/admin/postagens/:id/reativar   corpo: { justificativa }  -> { postagem: { id, status } }
export async function reactivate(req, res) {
  const postId = validatePostId(req.params.id);
  const { justificativa } = validateModerationInput(req.body);
  const postagem = await service.reactivatePost({ adminId: req.auth.user.id, postId, justificativa });
  res.json({ postagem });
}
