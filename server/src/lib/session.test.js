import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import jwt from 'jsonwebtoken';

// O session.js lê o ambiente ao ser carregado, então definimos valores de teste ANTES de importá-lo.
// (valores já presentes em process.env têm prioridade sobre o arquivo .env)
const SECRET = 'segredo-de-teste-'.padEnd(48, 'x');
process.env.DATABASE_URL = 'mysql://usuario:senha@localhost:3306/teste';
process.env.JWT_SECRET = SECRET;
process.env.SESSION_HOURS = '8';
process.env.NODE_ENV = 'development';

const { SESSION_COOKIE, clearSessionCookie, createSessionToken, readSessionToken, setSessionCookie } =
  await import('./session.js');

const base64url = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');

describe('token de sessão', () => {
  it('ida e volta: devolve o id do usuário', () => {
    assert.equal(readSessionToken(createSessionToken(42)), 42);
  });

  it('guarda só o id (nada de perfil, status ou dados pessoais)', () => {
    const payload = jwt.decode(createSessionToken(7));
    assert.deepEqual(Object.keys(payload).sort(), ['exp', 'iat', 'sub']);
  });

  it('rejeita token adulterado', () => {
    const token = createSessionToken(1);
    const [header, , signature] = token.split('.');
    const forgedPayload = Buffer.from(JSON.stringify({ sub: '999', exp: 9999999999 })).toString('base64url');
    assert.equal(readSessionToken(`${header}.${forgedPayload}.${signature}`), null);
  });

  it('rejeita token assinado com outro segredo', () => {
    const foreign = jwt.sign({}, 'outro-segredo-qualquer-com-mais-de-32-caracteres', { subject: '1', expiresIn: 60 });
    assert.equal(readSessionToken(foreign), null);
  });

  it('rejeita token expirado', () => {
    const expired = jwt.sign({ exp: Math.floor(Date.now() / 1000) - 10 }, SECRET, { subject: '1' });
    assert.equal(readSessionToken(expired), null);
  });

  it('rejeita token sem assinatura (alg: none)', () => {
    const forged = `${base64url({ alg: 'none', typ: 'JWT' })}.${base64url({ sub: '1', exp: 9999999999 })}.`;
    assert.equal(readSessionToken(forged), null);
  });

  it('rejeita lixo, vazio e valores que não são texto', () => {
    assert.equal(readSessionToken('isso.nao.e-um-token'), null);
    assert.equal(readSessionToken(''), null);
    assert.equal(readSessionToken(undefined), null);
    assert.equal(readSessionToken(12345), null);
  });
});

describe('cookie de sessão', () => {
  it('é criado httpOnly, sameSite lax, com duração de 8 horas', () => {
    let call;
    const res = { cookie: (...args) => { call = args; } };
    setSessionCookie(res, 'token-qualquer');

    const [name, value, options] = call;
    assert.equal(name, SESSION_COOKIE);
    assert.equal(value, 'token-qualquer');
    assert.equal(options.httpOnly, true);
    assert.equal(options.sameSite, 'lax');
    assert.equal(options.path, '/');
    assert.equal(options.secure, false); // desenvolvimento
    assert.equal(options.maxAge, 8 * 60 * 60 * 1000);
  });

  it('é apagado com as mesmas opções de criação (sem maxAge)', () => {
    let call;
    const res = { clearCookie: (...args) => { call = args; } };
    clearSessionCookie(res);

    const [name, options] = call;
    assert.equal(name, SESSION_COOKIE);
    assert.equal(options.httpOnly, true);
    assert.equal(options.sameSite, 'lax');
    assert.equal(options.path, '/');
    assert.equal('maxAge' in options, false);
  });
});