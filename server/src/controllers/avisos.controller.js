import * as service from '../services/avisos.service.js';
import { validateNoticeId, validateNoticeInput, validateNoticesQuery } from '../validators/aviso.validator.js';

// Quem está logado: o middleware requireAuth guarda o estado da sessão em req.auth.
const viewerOf = (req) => ({ id: req.auth.user.id, tipo: req.auth.user.tipo_usuario });

// POST /api/avisos   (multipart/form-data: titulo?, conteudo?, imagem?)  -> 201 { aviso }   [só administrador]
export async function create(req, res) {
  const input = validateNoticeInput(req.body, Boolean(req.file));
  const aviso = await service.createNotice(viewerOf(req), input, req.file);
  res.status(201).json({ aviso });
}

// GET /api/avisos?antesDe=<id>&limite=10  -> { avisos, temMais }
export async function list(req, res) {
  res.json(await service.listNotices(viewerOf(req), validateNoticesQuery(req.query)));
}

// GET /api/avisos/:id  -> { aviso }
export async function show(req, res) {
  const aviso = await service.getNotice(viewerOf(req), validateNoticeId(req.params.id));
  res.json({ aviso });
}

// DELETE /api/avisos/:id  -> { excluido: true }   [só o administrador que publicou]
export async function remove(req, res) {
  res.json(await service.deleteNotice(viewerOf(req), validateNoticeId(req.params.id)));
}
