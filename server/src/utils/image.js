// Descobre o tipo REAL da imagem pelos primeiros bytes do arquivo ("assinatura").
// Não confiamos no nome nem no tipo informado pelo cliente: ambos podem ser falsos.
// SVG fica de fora de propósito (pode conter script).

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// Devolve { mime, ext } ou null se não for JPG, PNG ou WebP.
export function detectImageType(buffer) {
    if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

    // JPEG: começa com FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return { mime: 'image/jpeg', ext: 'jpg' };
    }

    // PNG: assinatura de 8 bytes
    if (buffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
        return { mime: 'image/png', ext: 'png' };
    }

    // WebP: "RIFF" + tamanho (4 bytes) + "WEBP"
    if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
        return { mime: 'image/webp', ext: 'webp' };
    }

    return null;
}