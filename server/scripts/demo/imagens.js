// Imagens da demonstração: os arquivos ficam em scripts/demo/imagens e são gravados no disco do jeito que o
// próprio sistema faz quando alguém envia uma imagem pela tela (mesmas funções do servidor: conferem o tipo
// REAL do arquivo, dão um nome novo e gravam em uploads/avatars, uploads/posts ou uploads/avisos).
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAX_IMAGE_BYTES, MAX_POST_IMAGE_BYTES } from '../../src/config/uploads.js';
import { removeAvatarImage, saveAvatarImage } from '../../src/utils/avatarImage.js';
import { detectImageType } from '../../src/utils/image.js';
import { removeNoticeImage, saveNoticeImage } from '../../src/utils/noticeImage.js';
import { removePostImage, savePostImage } from '../../src/utils/postImage.js';

const PASTA = fileURLToPath(new URL('./imagens', import.meta.url));

// Cada tipo sabe gravar, apagar e qual o tamanho máximo (o mesmo que as telas impõem).
const TIPOS = {
  avatar: { salvar: saveAvatarImage, apagar: removeAvatarImage, max: MAX_IMAGE_BYTES, nome: 'foto de perfil' },
  postagem: { salvar: savePostImage, apagar: removePostImage, max: MAX_POST_IMAGE_BYTES, nome: 'imagem de postagem' },
  aviso: { salvar: saveNoticeImage, apagar: removeNoticeImage, max: MAX_POST_IMAGE_BYTES, nome: 'imagem de aviso' },
};

// O que ESTE script gravou nesta execução (para desfazer se algo falhar no meio).
const gravadas = [];

/** Lê e confere uma imagem da pasta (existe? cabe no limite? é JPG, PNG ou WebP de verdade?). Devolve o buffer. */
async function ler(tipo, relativo) {
  let buffer;
  try {
    buffer = await readFile(path.join(PASTA, relativo));
  } catch {
    throw new Error(`Imagem não encontrada: scripts/demo/imagens/${relativo}`);
  }
  if (buffer.length > TIPOS[tipo].max) {
    throw new Error(`Imagem grande demais para ${TIPOS[tipo].nome}: ${relativo} (${Math.round(buffer.length / 1024)} KB).`);
  }
  return buffer;
}

/** Confere antes de começar: se alguma imagem faltar ou estiver errada, nada é gravado no banco. */
export async function conferirImagens(lista) {
  for (const { tipo, relativo } of lista) {
    const buffer = await ler(tipo, relativo);
    if (!detectImageType(buffer)) throw new Error(`Formato inválido (use JPG, PNG ou WebP): ${relativo}`);
  }
}

/** Grava uma imagem e devolve o caminho que vai para a coluna `imagem` (ex.: "avatars/<uuid>.jpg"). */
export async function gravarImagem(tipo, relativo) {
  const buffer = await ler(tipo, relativo);
  const caminho = await TIPOS[tipo].salvar({ buffer });
  gravadas.push({ tipo, caminho });
  return caminho;
}

/** Apaga as imagens que esta execução gravou (usado quando o cenário falha no meio). */
export async function desfazerImagensGravadas() {
  for (const { tipo, caminho } of gravadas.splice(0)) await TIPOS[tipo].apagar(caminho);
}

/** Apaga arquivos de uma lista de caminhos já gravados no banco, por tipo (nunca lança erro). */
export async function apagarArquivos({ avatars = [], postagens = [], avisos = [] }) {
  for (const c of avatars) await TIPOS.avatar.apagar(c);
  for (const c of postagens) await TIPOS.postagem.apagar(c);
  for (const c of avisos) await TIPOS.aviso.apagar(c);
}
