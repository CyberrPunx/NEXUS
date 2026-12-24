import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { POSTS_DIR } from '../config/uploads.js';
import { AppError } from './AppError.js';
import { detectImageType } from './image.js';

// Nome que NÓS geramos: uuid + extensão. Só esse formato é aceito na hora de apagar,
// então um valor estranho na coluna `imagem` nunca consegue apontar para fora de uploads/posts.
const STORED_PATH = /^posts\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp))$/;

/**
 * Confere o conteúdo REAL do arquivo (JPG, PNG ou WebP) e grava em uploads/posts.
 * Devolve o caminho que vai para postagem.imagem, ex.: "posts/3f2c...-....png".
 * (O frontend monta a URL com imageUrl(), igual à foto de perfil.)
 */
export async function savePostImage(file) {
  const type = detectImageType(file?.buffer);
  if (!type) {
    const message = 'Formato de imagem inválido. Use JPG, PNG ou WebP.';
    throw new AppError(400, 'VALIDATION_ERROR', message, { imagem: message });
  }

  const name = `${randomUUID()}.${type.ext}`;
  await mkdir(POSTS_DIR, { recursive: true });
  await writeFile(path.join(POSTS_DIR, name), file.buffer, { flag: 'wx' }); // wx: nunca sobrescreve
  return `posts/${name}`;
}

/**
 * Apaga a imagem de uma postagem. Nunca lança erro: se o arquivo já não existe, tudo bem;
 * se falhar por outro motivo, só registra (a postagem já foi tratada no banco).
 */
export async function removePostImage(stored) {
  if (!stored) return;
  const match = STORED_PATH.exec(String(stored).replace(/^\/?uploads\//, ''));
  if (!match) {
    console.warn('Imagem de postagem com caminho inesperado, não apagada:', stored);
    return;
  }
  try {
    await unlink(path.join(POSTS_DIR, match[1]));
  } catch (err) {
    if (err?.code !== 'ENOENT') console.warn('Não foi possível apagar a imagem da postagem:', err);
  }
}
