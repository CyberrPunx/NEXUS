import multer from 'multer';
import { MAX_IMAGE_BYTES } from '../config/uploads.js';
import { AppError } from '../utils/AppError.js';

// Rota inexistente (404)
export function notFoundHandler(req, res) {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: 'Rota não encontrada.' },
  });
}

// Erros do multer (upload) -> mesma forma de erro de validação do resto da API
function handleMulterError(err, res) {
  const maxMb = MAX_IMAGE_BYTES / (1024 * 1024);

  if (err.code === 'LIMIT_FILE_SIZE') {
    const message = `A imagem é muito grande. O tamanho máximo é ${maxMb} MB.`;
    return res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message, fields: { imagem: message } },
    });
  }

  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    const message = 'Envie apenas uma imagem, no campo "imagem".';
    return res.status(400).json({
      error: { code: 'VALIDATION_ERROR', message, fields: { imagem: message } },
    });
  }

  // Demais limites (muitos campos, campo gigante...)
  return res.status(400).json({
    error: { code: 'INVALID_REQUEST', message: 'Requisição inválida.' },
  });
}

// Formato padrão de TODA resposta de erro da API:
// { "error": { "code": "...", "message": "...", "fields": { campo: "mensagem" } } }
// O parâmetro "next" precisa existir (4 parâmetros) para o Express reconhecer
// esta função como tratadora de erros.
export function errorHandler(err, req, res, next) {
  // Erro esperado, lançado por nós
  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: { code: err.code, message: err.message, fields: err.fields },
    });
  }

  // Erro no upload de arquivo
  if (err instanceof multer.MulterError) {
    return handleMulterError(err, res);
  }

  // JSON enviado com sintaxe quebrada
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: { code: 'INVALID_JSON', message: 'O corpo da requisição não é um JSON válido.' },
    });
  }

  // Qualquer outro erro é inesperado: registramos no console do servidor
  // e devolvemos uma mensagem genérica (nunca detalhes internos).
  console.error('Erro inesperado:', err);
  return res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Erro interno do servidor. Tente novamente mais tarde.' },
  });
}