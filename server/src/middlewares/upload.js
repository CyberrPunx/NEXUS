import multer from 'multer';
import { MAX_IMAGE_BYTES, MAX_POST_IMAGE_BYTES } from '../config/uploads.js';
import { AppError } from '../utils/AppError.js';

// Recebe multipart/form-data. memoryStorage: o arquivo fica na memória (máx. 2 MB)
// até conferirmos o conteúdo real; só depois é gravado em disco.
// O tipo informado pelo cliente é ignorado de propósito (ver utils/image.js).
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: MAX_IMAGE_BYTES, // tamanho máximo da imagem
        files: 1, // no máximo 1 arquivo
        fields: 10, // no máximo 10 campos de texto
        fieldSize: 10 * 1024, // cada campo de texto: até 10 KB
        parts: 12,
    },
});

// O arquivo deve vir no campo "imagem" (o mesmo nome que o frontend já usa).
export const uploadAvatar = upload.single('imagem');

// ---- Postagens ----
// Mesmo esquema, com limite maior (5 MB) e só os campos de texto da postagem.
const postUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: MAX_POST_IMAGE_BYTES,
        files: 1,
        fields: 4, // titulo e conteudo (sobra uma margem)
        fieldSize: 10 * 1024,
        parts: 6,
    },
}).single('imagem');

// Envolvemos o multer só para a mensagem de "imagem grande" citar o limite certo (5 MB):
// o errorHandler geral fala em 2 MB, que é o limite da foto de perfil.
// Os demais erros do multer seguem para o errorHandler normalmente.
export function uploadPostImage(req, res, next) {
    postUpload(req, res, (err) => {
        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
            const maxMb = MAX_POST_IMAGE_BYTES / (1024 * 1024);
            const message = `A imagem é muito grande. O tamanho máximo é ${maxMb} MB.`;
            return next(new AppError(400, 'VALIDATION_ERROR', message, { imagem: message }));
        }
        return next(err);
    });
}
