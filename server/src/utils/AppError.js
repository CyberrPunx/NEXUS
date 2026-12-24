// Erro "esperado", com status HTTP e um código que o frontend pode reconhecer.
// Exemplo: throw new AppError(409, 'EMAIL_ALREADY_EXISTS', 'E-mail já cadastrado.');
export class AppError extends Error {
  constructor(status, code, message, fields = undefined) {
    super(message);
    this.name = 'AppError';
    this.status = status; // código HTTP (400, 409...)
    this.code = code; // texto estável, ex.: 'VALIDATION_ERROR'
    this.fields = fields; // erros por campo: { cpf: 'CPF inválido.' }
  }
}