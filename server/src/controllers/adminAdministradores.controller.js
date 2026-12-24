import { AppError } from '../utils/AppError.js';
import { createAdmin, getPrimaryAdminId, listAdmins, setAdminDeactivated } from '../services/administradores.service.js';
import { validateAlunoInput } from '../validators/aluno.validator.js';

// GET /api/admin/administradores
// Resposta: { administradores: [{ id, nome, sobrenome, username, email, imagem, desativada, principal }],
//             podeGerenciarStatus }
// podeGerenciarStatus é true só para o administrador principal (o frontend usa para mostrar os botões;
// o servidor confere de novo em cada ação).
export async function list(req, res) {
  const [administradores, primaryId] = await Promise.all([listAdmins(), getPrimaryAdminId()]);
  res.json({ administradores, podeGerenciarStatus: req.auth.user.id === primaryId });
}

const readTargetId = (req) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) throw new AppError(404, 'ADMIN_NOT_FOUND', 'Administrador não encontrado.');
  return id;
};

// POST /api/admin/administradores/:id/desativar  e  /:id/reativar  (só o administrador principal)
// Resposta: { administrador }. Erros: 403 PRIMARY_ADMIN_REQUIRED / PRIMARY_ADMIN_PROTECTED, 404 ADMIN_NOT_FOUND.
export async function deactivate(req, res) {
  res.json({ administrador: await setAdminDeactivated(readTargetId(req), true) });
}
export async function reactivate(req, res) {
  res.json({ administrador: await setAdminDeactivated(readTargetId(req), false) });
}

// POST /api/admin/administradores
// corpo: { nome, sobrenome, username, cpf, data_nascimento, email, senha }
// Reaproveita as MESMAS regras de validação do cadastro de aluno; qualquer outro campo enviado
// (ex.: tipo_usuario) é ignorado: o perfil ADM é definido pelo servidor.
// Resposta (201): { administrador: { id, nome, sobrenome, username, email, imagem } }
// Erros: 400 VALIDATION_ERROR (fields por campo), 409 EMAIL_ALREADY_EXISTS / USERNAME_ALREADY_EXISTS.
export async function create(req, res) {
  const data = validateAlunoInput(req.body);
  const administrador = await createAdmin(data);
  res.status(201).json({ administrador });
}
