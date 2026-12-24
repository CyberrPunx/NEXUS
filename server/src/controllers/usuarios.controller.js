import * as usuariosService from '../services/usuarios.service.js';
import { AppError } from '../utils/AppError.js';

const SUGGESTIONS_DEFAULT = 5;
const SUGGESTIONS_MAX = 20;

// Id do usuário logado. O middleware requireAuth guarda o estado da sessão em
// req.auth = { user, access, regra } (veja middlewares/auth.js), e user.id vem do auth.service.
const currentUserId = (req) => req.auth.user.id;

// Converte um parâmetro em inteiro positivo ou responde 400 apontando o campo.
function positiveInt(value, field) {
    const number = Number(value);
    if (!Number.isInteger(number) || number <= 0) {
        throw new AppError(400, 'VALIDATION_ERROR', 'Parâmetro inválido.', { [field]: 'Valor inválido.' });
    }
    return number;
}

// GET /api/usuarios/sugestoes?limite=5&antesDe=<id>
export async function listSuggestions(req, res) {
    const limit =
        req.query.limite === undefined
            ? SUGGESTIONS_DEFAULT
            : Math.min(positiveInt(req.query.limite, 'limite'), SUGGESTIONS_MAX);
    const beforeId = req.query.antesDe === undefined ? undefined : positiveInt(req.query.antesDe, 'antesDe');

    const result = await usuariosService.listSuggestions(currentUserId(req), { limit, beforeId });
    res.json(result);
}

// POST /api/usuarios/:id/seguir
export async function follow(req, res) {
    const result = await usuariosService.followUser(currentUserId(req), positiveInt(req.params.id, 'id'));
    res.json(result);
}

// DELETE /api/usuarios/:id/seguir
export async function unfollow(req, res) {
    const result = await usuariosService.unfollowUser(currentUserId(req), positiveInt(req.params.id, 'id'));
    res.json(result);
}
