import multer from 'multer';
import { MAX_IMAGE_BYTES } from '../config/uploads.js';
import { AppError } from '../utils/AppError.js';

// Foto de perfil: 1 imagem no campo "imagem", até 2 MB (o mesmo limite do cadastro), nenhum outro campo.
const photoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 2, fieldSize: 1024, parts: 4 },
}).single('imagem');

// Envolvemos o multer só para a mensagem de "imagem grande" citar o limite certo.
export function uploadProfilePhoto(req, res, next) {
  photoUpload(req, res, (err) => {
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      const maxMb = MAX_IMAGE_BYTES / (1024 * 1024);
      const message = `A imagem é muito grande. O tamanho máximo é ${maxMb} MB.`;
      return next(new AppError(400, 'VALIDATION_ERROR', message, { imagem: message }));
    }
    return next(err);
  });
}
