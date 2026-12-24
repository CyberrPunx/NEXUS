import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { AVATARS_DIR } from '../config/uploads.js';
import { AppError } from './AppError.js';
import { detectImageType } from './image.js';

// Nome que NÓS geramos: uuid + extensão. Só esse formato é aceito na hora de apagar,
// então um valor estranho na coluna `imagem` nunca consegue apontar para fora de uploads/avatars.
const STORED_PATH = /^avatars\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp))$/;

/** Confere o conteúdo REAL do arquivo (JPG, PNG ou WebP) e grava em uploads/avatars. Devolve "avatars/<uuid>.<ext>". */
export async function saveAvatarImage(file) {
  const type = detectImageType(file?.buffer);
  if (!type) {
    const message = 'Formato de imagem inválido. Use JPG, PNG ou WebP.';
    throw new AppError(400, 'VALIDATION_ERROR', message, { imagem: message });
  }

  const name = `${randomUUID()}.${type.ext}`;
  await mkdir(AVATARS_DIR, { recursive: true });
  await writeFile(path.join(AVATARS_DIR, name), file.buffer, { flag: 'wx' }); // wx: nunca sobrescreve
  return `avatars/${name}`;
}

/** Apaga uma foto de perfil. Nunca lança erro (o banco já foi tratado). Caminho fora do padrão: não apaga nada. */
export async function removeAvatarImage(stored) {
  if (!stored) return;
  const match = STORED_PATH.exec(String(stored).replace(/^\/?uploads\//, ''));
  if (!match) {
    console.warn('Foto de perfil com caminho inesperado, arquivo não apagado:', stored);
    return;
  }
  try {
    await unlink(path.join(AVATARS_DIR, match[1]));
  } catch (err) {
    if (err?.code !== 'ENOENT') console.warn('Não foi possível apagar a foto de perfil:', err);
  }
}
