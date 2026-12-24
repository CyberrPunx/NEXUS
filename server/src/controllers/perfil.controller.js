import * as service from '../services/perfil.service.js';
import { validateListPage, validateProfileUpdate, validateProfileUsername } from '../validators/perfil.validator.js';

// Quem está logado: o middleware requireAuth guarda o estado da sessão em req.auth.
const viewerOf = (req) => ({ id: req.auth.user.id, tipo: req.auth.user.tipo_usuario });

// GET /api/perfil/:username  -> { perfil }
export async function show(req, res) {
  const perfil = await service.getProfile(viewerOf(req), validateProfileUsername(req.params.username));
  res.json({ perfil });
}

// GET /api/perfil/:username/seguidores?pagina=1  -> { usuarios, pagina, temMais }
export async function followers(req, res) {
  const username = validateProfileUsername(req.params.username);
  res.json(await service.listFollows(viewerOf(req), username, 'seguidores', validateListPage(req.query)));
}

// GET /api/perfil/:username/seguindo?pagina=1  -> { usuarios, pagina, temMais }
export async function following(req, res) {
  const username = validateProfileUsername(req.params.username);
  res.json(await service.listFollows(viewerOf(req), username, 'seguindo', validateListPage(req.query)));
}

// PATCH /api/perfil  { nome?, sobrenome?, sobreMim?, formacao?, contato? }  -> { perfil }   [só o próprio perfil]
export async function update(req, res) {
  const perfil = await service.updateProfile(viewerOf(req), validateProfileUpdate(req.body));
  res.json({ perfil });
}

// PUT /api/perfil/foto  (multipart/form-data: imagem)  -> { imagem }
export async function putPhoto(req, res) {
  res.json(await service.changePhoto(viewerOf(req), req.file));
}

// DELETE /api/perfil/foto  -> { imagem: null }
export async function deletePhoto(req, res) {
  res.json(await service.removePhoto(viewerOf(req)));
}
