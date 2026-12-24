import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { AVATARS_DIR, UPLOADS_URL_PREFIX } from '../config/uploads.js';

// ÚNICO lugar que sabe ONDE as imagens ficam (hoje: disco local).
// Para migrar para a nuvem (S3, Cloudinary...), só este arquivo muda.

// Salva a imagem com nome aleatório. A extensão vem do tipo REAL detectado,
// nunca do nome enviado pelo cliente. Devolve o caminho público (vai para usuario.imagem).
export async function saveAvatar(buffer, ext) {
    await mkdir(AVATARS_DIR, { recursive: true });
    const filename = `${randomUUID()}.${ext}`;
    await writeFile(path.join(AVATARS_DIR, filename), buffer, { flag: 'wx' }); // 'wx': nunca sobrescreve
    return `${UPLOADS_URL_PREFIX}/avatars/${filename}`;
}

// Remove uma imagem salva (usado se o cadastro falhar depois do upload).
// path.basename garante que só apagamos arquivos dentro da pasta de avatares.
export async function deleteAvatar(publicPath) {
    if (!publicPath) return;
    try {
        await unlink(path.join(AVATARS_DIR, path.basename(publicPath)));
    } catch {
        /* já não existe: tudo bem */
    }
}