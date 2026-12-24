import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isRealDate, todayISO, toDateOnly } from './date.js';

describe('isRealDate', () => {
    it('aceita data real', () => assert.equal(isRealDate('2000-02-29'), true));
    it('rejeita 29/02 em ano não bissexto', () => assert.equal(isRealDate('2001-02-29'), false));
    it('rejeita 31/02', () => assert.equal(isRealDate('2024-02-31'), false));
    it('rejeita mês 13', () => assert.equal(isRealDate('2024-13-01'), false));
    it('rejeita formato diferente', () => assert.equal(isRealDate('01/02/2000'), false));
});

describe('todayISO / toDateOnly', () => {
    it('formata a data local', () => assert.equal(todayISO(new Date(2026, 9, 8)), '2026-10-08'));
    it('converte para UTC sem mudar o dia', () =>
        assert.equal(toDateOnly('2000-05-17').toISOString(), '2000-05-17T00:00:00.000Z'));
});