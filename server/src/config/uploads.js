import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Pasta onde as imagens ficam: server/uploads (independe de onde o comando é executado).
export const UPLOADS_DIR = fileURLToPath(new URL('../../uploads', import.meta.url));
export const AVATARS_DIR = path.join(UPLOADS_DIR, 'avatars');
export const POSTS_DIR = path.join(UPLOADS_DIR, 'posts');

// Prefixo da URL pública. Ex.: http://localhost:3000/uploads/avatars/arquivo.jpg
export const UPLOADS_URL_PREFIX = '/uploads';

// Mesmo limite do frontend (2 MB). O backend é quem realmente impõe.
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

// Imagem de postagem: até 5 MB (foto de perfil continua em 2 MB).
export const MAX_POST_IMAGE_BYTES = 5 * 1024 * 1024;
