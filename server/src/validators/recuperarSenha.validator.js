import { AppError } from '../utils/AppError.js';
import { isValidCpf, onlyDigits } from '../utils/cpf.js';
import { ALUNO_RULES } from './aluno.validator.js';

// Mesmas regras do cadastro (formato do e-mail, tamanho do e-mail e da senha, CPF válido).
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const text = (value) => (typeof value === 'string' ? value : '');

const validationError = (fields, message = 'Confira os campos e tente novamente.') =>
  new AppError(400, 'VALIDATION_ERROR', message, fields);

/**
 * Etapa 1: e-mail + CPF. Só checa o FORMATO (isso não revela se a conta existe):
 * devolve { email (minúsculo), cpf (só dígitos) }.
 */
export function validateVerifyInput(body) {
  const email = text(body?.email).trim().toLowerCase();
  const cpf = text(body?.cpf).trim();

  const fields = {};
  if (!email) fields.email = 'Informe seu e-mail.';
  else if (email.length > ALUNO_RULES.emailMax) fields.email = `Use no máximo ${ALUNO_RULES.emailMax} caracteres.`;
  else if (!EMAIL_REGEX.test(email)) fields.email = 'Informe um e-mail válido (ex.: nome@dominio.com).';

  if (!cpf) fields.cpf = 'Informe seu CPF.';
  else if (!isValidCpf(cpf)) fields.cpf = 'CPF inválido. Confira os números digitados.';

  if (Object.keys(fields).length > 0) throw validationError(fields);
  return { email, cpf: onlyDigits(cpf) };
}

/** Etapa 2: código + nova senha (a senha não é alterada nem "trimada"). */
export function validateResetInput(body) {
  const token = text(body?.token);
  const senha = text(body?.senha);

  const fields = {};
  if (!senha) fields.senha = 'Crie uma senha.';
  else if (senha.length < ALUNO_RULES.senhaMin) fields.senha = `A senha deve ter no mínimo ${ALUNO_RULES.senhaMin} caracteres.`;
  else if (senha.length > ALUNO_RULES.senhaMax) fields.senha = `A senha deve ter no máximo ${ALUNO_RULES.senhaMax} caracteres.`;

  if (Object.keys(fields).length > 0) throw validationError(fields);
  return { token, senha };
}
