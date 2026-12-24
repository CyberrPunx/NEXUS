import { AppError } from '../utils/AppError.js';
import { ALUNO_RULES, RESERVED_USERNAMES } from './aluno.validator.js';

// Regras iguais às do cadastro (aluno.validator.js). As expressões regulares ficam aqui
// porque o cadastro não as exporta; se mudarem lá, mude aqui também.
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_REGEX = /^[a-z0-9]([a-z0-9._-]*[a-z0-9])?$/;

// Senha atual errada: 400 (e não 401), porque a sessão da pessoa continua válida.
export const wrongPasswordError = () =>
  new AppError(400, 'WRONG_PASSWORD', 'Senha atual incorreta.', { senhaAtual: 'Senha atual incorreta.' });

const text = (value) => (typeof value === 'string' ? value : ''); // não-texto vira vazio

function fail(fields) {
  throw new AppError(400, 'VALIDATION_ERROR', 'Há campos com dados inválidos. Confira e tente novamente.', fields);
}

// Senha atual: só confere presença e o limite técnico. Se passar do limite nunca pode ser a
// senha de ninguém, então responde "incorreta" sem gastar Argon2 com texto gigante.
function readCurrentPassword(body, fields) {
  const senhaAtual = text(body?.senhaAtual); // senha NÃO é alterada (nem trim)
  if (!senhaAtual) fields.senhaAtual = 'Informe a senha atual.';
  else if (senhaAtual.length > ALUNO_RULES.senhaMax) throw wrongPasswordError();
  return senhaAtual;
}

/** PATCH /api/conta/username  { username } */
export function validateUsernameChange(body) {
  const username = text(body?.username).trim().toLowerCase();
  const fields = {};

  if (!username) fields.username = 'Escolha um nome de usuário.';
  else if (username.length < ALUNO_RULES.usernameMin)
    fields.username = `O nome de usuário deve ter no mínimo ${ALUNO_RULES.usernameMin} caracteres.`;
  else if (username.length > ALUNO_RULES.usernameMax)
    fields.username = `O nome de usuário deve ter no máximo ${ALUNO_RULES.usernameMax} caracteres.`;
  else if (!USERNAME_REGEX.test(username))
    fields.username = 'Use só letras minúsculas, números, ponto, underline ou hífen, sem começar nem terminar com símbolo.';
  else if (RESERVED_USERNAMES.includes(username)) fields.username = 'Este nome de usuário não está disponível.';

  if (Object.keys(fields).length > 0) fail(fields);
  return { username };
}

/** PATCH /api/conta/email  { email, senhaAtual } */
export function validateEmailChange(body) {
  const email = text(body?.email).trim().toLowerCase();
  const fields = {};

  if (!email) fields.email = 'Informe o novo e-mail.';
  else if (email.length > ALUNO_RULES.emailMax) fields.email = `Use no máximo ${ALUNO_RULES.emailMax} caracteres.`;
  else if (!EMAIL_REGEX.test(email)) fields.email = 'Informe um e-mail válido (ex.: nome@dominio.com).';

  const senhaAtual = readCurrentPassword(body, fields);
  if (Object.keys(fields).length > 0) fail(fields);
  return { email, senhaAtual };
}

/** PATCH /api/conta/senha  { senhaAtual, novaSenha }  (a confirmação é só da tela) */
export function validatePasswordChange(body) {
  const novaSenha = text(body?.novaSenha);
  const fields = {};

  if (!novaSenha) fields.novaSenha = 'Crie a nova senha.';
  else if (novaSenha.length < ALUNO_RULES.senhaMin)
    fields.novaSenha = `A senha deve ter no mínimo ${ALUNO_RULES.senhaMin} caracteres.`;
  else if (novaSenha.length > ALUNO_RULES.senhaMax)
    fields.novaSenha = `A senha deve ter no máximo ${ALUNO_RULES.senhaMax} caracteres.`;

  const senhaAtual = readCurrentPassword(body, fields);
  if (Object.keys(fields).length > 0) fail(fields);
  return { senhaAtual, novaSenha };
}

/** POST /api/conta/desativar  { senhaAtual } */
export function validateAccountDeactivation(body) {
  const fields = {};
  const senhaAtual = readCurrentPassword(body, fields);
  if (Object.keys(fields).length > 0) fail(fields);
  return { senhaAtual };
}
