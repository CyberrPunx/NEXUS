import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isValidCpf, onlyDigits } from './cpf.js';

describe('isValidCpf', () => {
    it('aceita CPF válido com máscara', () => assert.equal(isValidCpf('529.982.247-25'), true));
    it('aceita CPF válido sem máscara', () => assert.equal(isValidCpf('52998224725'), true));
    it('rejeita dígito verificador errado', () => assert.equal(isValidCpf('529.982.247-26'), false));
    it('rejeita sequência repetida', () => assert.equal(isValidCpf('111.111.111-11'), false));
    it('rejeita tamanho errado', () => assert.equal(isValidCpf('1234567890'), false));
    it('rejeita vazio e valores que não são texto', () => {
        assert.equal(isValidCpf(''), false);
        assert.equal(isValidCpf(undefined), false);
    });
});

describe('onlyDigits', () => {
    it('remove tudo que não é número', () => assert.equal(onlyDigits('529.982.247-25'), '52998224725'));
});