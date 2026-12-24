import multer from 'multer';
import { MAX_POST_IMAGE_BYTES } from '../config/uploads.js';
import { AppError } from '../utils/AppError.js';

// Igual ao upload das postagens (até 5 MB, 1 imagem no campo "imagem", só os campos de texto do aviso),
// em arquivo próprio para não mexer no middlewares/upload.js que já funciona.
const noticeUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_POST_IMAGE_BYTES,
    files: 1,
    fields: 4, // titulo e conteudo (sobra uma margem)
    fieldSize: 10 * 1024,
    parts: 6,
  },
}).single('imagem');

// Envolvemos o multer só para a mensagem de "imagem grande" citar o limite certo (5 MB).
export function uploadNoticeImage(req, res, next) {
  noticeUpload(req, res, (err) => {
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      const maxMb = MAX_POST_IMAGE_BYTES / (1024 * 1024);
      const message = `A imagem é muito grande. O tamanho máximo é ${maxMb} MB.`;
      return next(new AppError(400, 'VALIDATION_ERROR', message, { imagem: message }));
    }
    return next(err);
  });
}
