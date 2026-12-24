import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { detectImageType } from './image.js';

const pad = (bytes) => Buffer.concat([Buffer.from(bytes), Buffer.alloc(16)]);

describe('detectImageType', () => {
    it('reconhece JPEG', () =>
        assert.deepEqual(detectImageType(pad([0xff, 0xd8, 0xff, 0xe0])), { mime: 'image/jpeg', ext: 'jpg' }));

    it('reconhece PNG', () =>
        assert.deepEqual(
            detectImageType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
            { mime: 'image/png', ext: 'png' },
        ));

    it('reconhece WebP', () => {
        const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 ')]);
        assert.deepEqual(detectImageType(webp), { mime: 'image/webp', ext: 'webp' });
    });

    it('rejeita texto com nome de imagem', () =>
        assert.equal(detectImageType(Buffer.from('isto não é uma imagem de verdade')), null));

    it('rejeita SVG', () =>
        assert.equal(detectImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>')), null));

    it('rejeita RIFF que não é WebP (ex.: WAV)', () => {
        const wav = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVEfmt ')]);
        assert.equal(detectImageType(wav), null);
    });

    it('rejeita arquivo muito curto e valores que não são Buffer', () => {
        assert.equal(detectImageType(Buffer.from([0xff, 0xd8, 0xff])), null);
        assert.equal(detectImageType('texto'), null);
        assert.equal(detectImageType(undefined), null);
    });
});