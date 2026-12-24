import { AppError } from '../utils/AppError.js';
import { invalidCredentialsError } from '../utils/access.js';

// Mesmos limites do cadastro (colunas do banco e limite técnico da senha).
const EMAIL_MAX = 250;
const SENHA_MAX = 128;

/**
 * Lê e limpa as credenciais do login.
 * - Campo ausente/vazio: 400 com mensagem por campo.
 * - Tamanho absurdo: nunca é uma credencial válida; responde como credencial inválida
 *   (401) e evita gastar processamento com um hash gigante.
 */
export function validateLoginInput(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const senha = typeof body?.senha === 'string' ? body.senha : ''; // senha não é alterada

  const fields = {};
  if (!email) fields.email = 'Informe seu e-mail.';
  if (!senha) fields.senha = 'Informe sua senha.';
  if (Object.keys(fields).length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Informe seu e-mail e sua senha.', fields);
  }

  if (email.length > EMAIL_MAX || senha.length > SENHA_MAX) throw invalidCredentialsError();

  return { email, senha };
}

/**
 * Lê o id da regra enviada no aceite. Aceita número inteiro ou texto só com dígitos.
 * (Number(true) vale 1; por isso a checagem é estrita.)
 */
export function validateAceiteInput(body) {
  const raw = body?.regraId;
  const isIntegerNumber = typeof raw === 'number' && Number.isInteger(raw);
  const isDigitString = typeof raw === 'string' && /^\d+$/.test(raw);
  const regraId = isIntegerNumber ? raw : isDigitString ? Number(raw) : 0;

  if (!Number.isSafeInteger(regraId) || regraId <= 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Informe a regra que está sendo aceita.', {
      regraId: 'Regra inválida.',
    });
  }

  return { regraId };
}