import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ACCESS, accessError, decideAccess } from './access.js';

const aluno = (status) => ({ tipo_usuario: 'ALUNO', aluno: { status }, adm: null });
const admin = { tipo_usuario: 'ADM', aluno: null, adm: { USUARIO_idUSUARIO: 1 } };
const regra = { idREGRA_COMUNIDADE: 5 };

describe('decideAccess: administrador', () => {
  it('entra mesmo SEM regra cadastrada (senão ninguém criaria a primeira)', () =>
    assert.equal(decideAccess(admin, null, false), ACCESS.OK));
  it('não precisa aceitar regra', () => assert.equal(decideAccess(admin, regra, false), ACCESS.OK));
  it('ADM sem linha em "adm" é inconsistência', () =>
    assert.equal(decideAccess({ tipo_usuario: 'ADM', aluno: null, adm: null }, regra, true), ACCESS.UNAVAILABLE));
});

describe('decideAccess: aluno', () => {
  it('ativo e sem regra cadastrada: NO_RULE', () =>
    assert.equal(decideAccess(aluno('ATIVO'), null, false), ACCESS.NO_RULE));
  it('ativo, regra existe e não aceitou: RULE_PENDING', () =>
    assert.equal(decideAccess(aluno('ATIVO'), regra, false), ACCESS.RULE_PENDING));
  it('ativo e aceitou a regra atual: OK', () =>
    assert.equal(decideAccess(aluno('ATIVO'), regra, true), ACCESS.OK));
  it('suspenso: SUSPENDED, mesmo tendo aceitado a regra', () =>
    assert.equal(decideAccess(aluno('SUSPENSO'), regra, true), ACCESS.SUSPENDED));
  it('suspenso e sem regra: SUSPENDED (suspensão vem antes)', () =>
    assert.equal(decideAccess(aluno('SUSPENSO'), null, false), ACCESS.SUSPENDED));
  it('ALUNO sem linha em "aluno" é inconsistência', () =>
    assert.equal(decideAccess({ tipo_usuario: 'ALUNO', aluno: null, adm: null }, regra, true), ACCESS.UNAVAILABLE));
  it('status desconhecido nunca libera o acesso', () =>
    assert.equal(decideAccess(aluno('OUTRO'), regra, true), ACCESS.UNAVAILABLE));
  it('tipo de usuário desconhecido nunca libera o acesso', () =>
    assert.equal(decideAccess({ tipo_usuario: 'X', aluno: null, adm: null }, regra, true), ACCESS.UNAVAILABLE));
});

describe('accessError', () => {
  it('SUSPENDED -> 403 com a mensagem combinada', () => {
    const err = accessError(ACCESS.SUSPENDED);
    assert.equal(err.status, 403);
    assert.equal(err.code, 'ACCOUNT_SUSPENDED');
    assert.equal(
      err.message,
      'Sua conta está suspensa no momento. Entre em contato com o administrador da sua instituição para solicitar a liberação do acesso.',
    );
  });

  it('NO_RULE -> 503 com a mensagem combinada', () => {
    const err = accessError(ACCESS.NO_RULE);
    assert.equal(err.status, 503);
    assert.equal(err.code, 'COMMUNITY_RULE_UNAVAILABLE');
    assert.equal(
      err.message,
      'O acesso está temporariamente indisponível, pois o administrador ainda não cadastrou a regra da comunidade. Tente novamente mais tarde.',
    );
  });

  it('RULE_PENDING -> 403 RULE_ACCEPTANCE_REQUIRED', () => {
    const err = accessError(ACCESS.RULE_PENDING);
    assert.equal(err.status, 403);
    assert.equal(err.code, 'RULE_ACCEPTANCE_REQUIRED');
  });

  it('UNAVAILABLE -> 403 ACCOUNT_UNAVAILABLE', () => {
    const err = accessError(ACCESS.UNAVAILABLE);
    assert.equal(err.status, 403);
    assert.equal(err.code, 'ACCOUNT_UNAVAILABLE');
  });

  it('OK não gera erro', () => assert.equal(accessError(ACCESS.OK), null));
});