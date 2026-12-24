import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateAceiteInput, validateLoginInput } from './auth.validator.js';

const fail = (fn) => {
  try {
    fn();
  } catch (err) {
    return err;
  }
  assert.fail('deveria ter lançado erro');
};

describe('validateLoginInput', () => {
  it('limpa o e-mail (espaços e maiúsculas) e mantém a senha intacta', () => {
    assert.deepEqual(validateLoginInput({ email: '  Ana@Exemplo.COM ', senha: ' senha 123 ' }), {
      email: 'ana@exemplo.com',
      senha: ' senha 123 ',
    });
  });

  it('campos ausentes: 400 com erro por campo', () => {
    const err = fail(() => validateLoginInput({}));
    assert.equal(err.status, 400);
    assert.equal(err.code, 'VALIDATION_ERROR');
    assert.deepEqual(Object.keys(err.fields).sort(), ['email', 'senha']);
  });

  it('corpo ausente e valores que não são texto: 400', () => {
    assert.equal(fail(() => validateLoginInput(undefined)).status, 400);
    assert.equal(fail(() => validateLoginInput({ email: 123, senha: ['x'] })).status, 400);
  });

  it('e-mail gigante vira credencial inválida (401)', () => {
    const err = fail(() => validateLoginInput({ email: `${'a'.repeat(251)}@x.com`, senha: 'abc12345' }));
    assert.equal(err.status, 401);
    assert.equal(err.code, 'INVALID_CREDENTIALS');
  });

  it('senha acima de 128 vira credencial inválida (401)', () => {
    const err = fail(() => validateLoginInput({ email: 'a@x.com', senha: 'a'.repeat(129) }));
    assert.equal(err.status, 401);
  });
});

describe('validateAceiteInput', () => {
  it('aceita número inteiro', () => assert.deepEqual(validateAceiteInput({ regraId: 5 }), { regraId: 5 }));
  it('aceita texto só com dígitos', () => assert.deepEqual(validateAceiteInput({ regraId: '12' }), { regraId: 12 }));

  it('rejeita valores inválidos', () => {
    for (const regraId of [0, -1, 1.5, 'abc', '1e3', '', true, null, undefined, {}, [1]]) {
      const err = fail(() => validateAceiteInput({ regraId }));
      assert.equal(err.status, 400, `deveria rejeitar ${JSON.stringify(regraId)}`);
      assert.ok(err.fields.regraId);
    }
  });

  it('rejeita corpo ausente', () => assert.equal(fail(() => validateAceiteInput(undefined)).status, 400));
});