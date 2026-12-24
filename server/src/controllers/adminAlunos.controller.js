import * as service from '../services/adminAlunos.service.js';
import {
  validateModerationInput,
  validateStudentId,
  validateStudentListQuery,
} from '../validators/adminAlunos.validator.js';

// GET /api/admin/alunos?busca=&status=ATIVO|SUSPENSO&pagina=1
// Resposta: { alunos: [{ id, nome, sobrenome, username, email, imagem, status,
//   suspensao: { data, justificativa, por: { nome, sobrenome, username } | null } | null }],
//   total, pagina, porPagina, totalPaginas }
export async function list(req, res) {
  res.json(await service.listStudents(validateStudentListQuery(req.query)));
}

// POST /api/admin/alunos/:id/suspender   corpo: { justificativa }  -> { aluno }
export async function suspend(req, res) {
  const alunoId = validateStudentId(req.params.id);
  const { justificativa } = validateModerationInput(req.body);
  const aluno = await service.suspendStudent({ adminId: req.auth.user.id, alunoId, justificativa });
  res.json({ aluno });
}

// POST /api/admin/alunos/:id/reativar   corpo: { justificativa }  -> { aluno }
export async function reactivate(req, res) {
  const alunoId = validateStudentId(req.params.id);
  const { justificativa } = validateModerationInput(req.body);
  const aluno = await service.reactivateStudent({ adminId: req.auth.user.id, alunoId, justificativa });
  res.json({ aluno });
}
