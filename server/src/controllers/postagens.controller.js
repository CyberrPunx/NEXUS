import * as service from '../services/postagens.service.js';
import {
  validateCommentId,
  validateCommentInput,
  validateCommentsQuery,
  validateFeedQuery,
  validateLikesQuery,
  validatePostId,
  validatePostInput,
} from '../validators/postagem.validator.js';

// Quem está logado: o middleware requireAuth guarda o estado da sessão em req.auth.
const viewerOf = (req) => ({ id: req.auth.user.id, tipo: req.auth.user.tipo_usuario });

// POST /api/postagens   (multipart/form-data: titulo?, conteudo?, imagem?)  -> 201 { postagem }
export async function create(req, res) {
  const input = validatePostInput(req.body, Boolean(req.file));
  const postagem = await service.createPost(viewerOf(req), input, req.file);
  res.status(201).json({ postagem });
}

// GET /api/postagens?aba=recentes|seguindo|salvos&autor=<username>&antesDe=<id>&limite=10
//   -> { postagens, temMais }
export async function list(req, res) {
  res.json(await service.listPosts(viewerOf(req), validateFeedQuery(req.query)));
}

// GET /api/postagens/:id  -> { postagem }
export async function show(req, res) {
  const postagem = await service.getPost(viewerOf(req), validatePostId(req.params.id));
  res.json({ postagem });
}

// DELETE /api/postagens/:id  -> { excluida: true }
export async function remove(req, res) {
  res.json(await service.deletePost(viewerOf(req), validatePostId(req.params.id)));
}

// POST /api/postagens/:id/curtir     -> { curtiu: true, totalCurtidas }
export async function like(req, res) {
  res.json(await service.likePost(viewerOf(req), validatePostId(req.params.id)));
}

// DELETE /api/postagens/:id/curtir   -> { curtiu: false, totalCurtidas }
export async function unlike(req, res) {
  res.json(await service.unlikePost(viewerOf(req), validatePostId(req.params.id)));
}

// POST /api/postagens/:id/salvar     -> { salvou: true }
export async function save(req, res) {
  res.json(await service.savePost(viewerOf(req), validatePostId(req.params.id)));
}

// DELETE /api/postagens/:id/salvar   -> { salvou: false }
export async function unsave(req, res) {
  res.json(await service.unsavePost(viewerOf(req), validatePostId(req.params.id)));
}

// GET /api/postagens/:id/curtidas?pagina=1
//   -> { usuarios: [{ ..., seguindo, eu }], total, pagina, porPagina, totalPaginas }
export async function listLikes(req, res) {
  res.json(await service.listLikes(viewerOf(req), validatePostId(req.params.id), validateLikesQuery(req.query)));
}

// GET /api/postagens/:id/comentarios?antesDe=<id>&limite=20  -> { comentarios, temMais, total }
export async function listComments(req, res) {
  res.json(
    await service.listComments(viewerOf(req), validatePostId(req.params.id), validateCommentsQuery(req.query)),
  );
}

// POST /api/postagens/:id/comentarios   corpo: { comentario }  -> 201 { comentario, totalComentarios }
export async function createComment(req, res) {
  const input = validateCommentInput(req.body);
  const result = await service.createComment(viewerOf(req), validatePostId(req.params.id), input);
  res.status(201).json(result);
}

// DELETE /api/postagens/:id/comentarios/:comentarioId  -> { excluido: true, totalComentarios }
export async function removeComment(req, res) {
  res.json(
    await service.deleteComment(
      viewerOf(req),
      validatePostId(req.params.id),
      validateCommentId(req.params.comentarioId),
    ),
  );
}
