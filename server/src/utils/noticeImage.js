import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { UPLOADS_DIR } from '../config/uploads.js';
import { AppError } from './AppError.js';
import { detectImageType } from './image.js';

// Imagens de avisos ficam em server/uploads/avisos (separadas das de postagens).
export const NOTICES_DIR = path.join(UPLOADS_DIR, 'avisos');

// Nome que NÓS geramos: uuid + extensão. Só esse formato é aceito na hora de apagar,
// então um valor estranho na coluna `imagem` nunca consegue apontar para fora de uploads/avisos.
const STORED_PATH = /^avisos\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:jpg|png|webp))$/;

/** Confere o conteúdo REAL do arquivo (JPG, PNG ou WebP) e grava em uploads/avisos. Devolve "avisos/<uuid>.<ext>". */
export async function saveNoticeImage(file) {
  const type = detectImageType(file?.buffer);
  if (!type) {
    const message = 'Formato de imagem inválido. Use JPG, PNG ou WebP.';
    throw new AppError(400, 'VALIDATION_ERROR', message, { imagem: message });
  }

  const name = `${randomUUID()}.${type.ext}`;
  await mkdir(NOTICES_DIR, { recursive: true });
  await writeFile(path.join(NOTICES_DIR, name), file.buffer, { flag: 'wx' }); // wx: nunca sobrescreve
  return `avisos/${name}`;
}

/** Apaga a imagem de um aviso. Nunca lança erro (o aviso já foi tratado no banco). */
export async function removeNoticeImage(stored) {
  if (!stored) return;
  const match = STORED_PATH.exec(String(stored).replace(/^\/?uploads\//, ''));
  if (!match) {
    console.warn('Imagem de aviso com caminho inesperado, não apagada:', stored);
    return;
  }
  try {
    await unlink(path.join(NOTICES_DIR, match[1]));
  } catch (err) {
    if (err?.code !== 'ENOENT') console.warn('Não foi possível apagar a imagem do aviso:', err);
  }
}
