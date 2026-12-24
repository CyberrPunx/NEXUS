import { apiRequest } from './api.js';
import { ENDPOINTS } from '../config/endpoints.js';

/**
 * Cadastro de aluno: POST /api/alunos (multipart/form-data).
 *
 * - `cpf` vai em texto puro (só dígitos) pelo HTTPS. O backend valida o CPF
 *   e grava o HASH Argon2; o frontend NUNCA gera hash.
 * - `senha` também vai em texto puro pelo HTTPS; o backend grava o hash.
 * - `tipo_usuario` NÃO é enviado: o backend define 'ALUNO'.
 * - `confirmarSenha` NÃO é enviado: é checagem só da interface.
 * - `imagem` só é anexada se o usuário escolheu uma foto (JPG/PNG/WebP, até 2 MB).
 *
 * Sucesso (201): { aluno: { id, nome, sobrenome, username, email, imagem, tipo_usuario } }
 * Erro: lança ApiError (veja parseRegisterError).
 */
export function registerStudent({ nome, sobrenome, username, cpf, data_nascimento, email, senha, imagem }) {
  const body = new FormData();
  body.append('nome', nome);
  body.append('sobrenome', sobrenome);
  body.append('username', username); // o backend converte para minúsculas
  body.append('cpf', cpf);
  body.append('data_nascimento', data_nascimento); // YYYY-MM-DD
  body.append('email', email);
  body.append('senha', senha);
  if (imagem) body.append('imagem', imagem);

  return apiRequest(ENDPOINTS.students.register, { method: 'POST', body });
}

/**
 * Traduz o erro do backend para o que a tela mostra.
 *
 * Formato do backend:
 *   { error: { code, message, fields?: { campo: 'mensagem' } } }
 * - 400 VALIDATION_ERROR: fields com nome, sobrenome, username, cpf, data_nascimento,
 *   email, senha e/ou imagem.
 * - 409 EMAIL_ALREADY_EXISTS: fields.email (e fields.username, se ele também já existir).
 * - 409 USERNAME_ALREADY_EXISTS: fields.username.
 * - 409 REGISTRATION_NOT_POSSIBLE: CPF já cadastrado. De propósito é uma mensagem genérica
 *   ("Não foi possível concluir o cadastro com os dados informados.") e SEM fields: a tela
 *   não pode dizer qual dado repetiu. A mensagem aparece como erro geral, acima do botão.
 * - 400 INVALID_REQUEST, 500 INTERNAL_ERROR, 503: só message.
 * - Falha de rede: status 0, só message.
 * (O CPF é único no sistema, mas nunca é apontado como campo com erro: veja acima.)
 *
 * Retorno:
 *   message: texto geral exibido acima do botão
 *   fieldErrors: { nomeDoCampo: 'mensagem' }
 */
export function parseRegisterError(error) {
  return {
    message: error?.data?.error?.message ?? error?.message ?? 'Ocorreu um erro inesperado.',
    fieldErrors: error?.data?.error?.fields ?? {},
  };
}