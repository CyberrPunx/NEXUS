// TESTE MANUAL do cadastro de administradores (usa o banco de verdade).
// Cria 2 administradores de TESTE (e-mails @example.com), percorre os casos
// e APAGA só o que foi criado por ele.
// Rode com:  node scripts/try-administradores-service.js
import assert from 'node:assert/strict';
import argon2 from 'argon2';
import { prisma } from '../src/lib/prisma.js';
import { createAdmin, listAdmins } from '../src/services/administradores.service.js';
import { login } from '../src/services/auth.service.js';
import { AppError } from '../src/utils/AppError.js';
import { validateAlunoInput } from '../src/validators/aluno.validator.js';

const people = {
  a: { email: 'teste.nexus.adm.a@example.com', username: 'teste.adm.a' },
  b: { email: 'teste.nexus.adm.b@example.com', username: 'teste.adm.b' },
};
const TEST_EMAILS = Object.values(people).map((person) => person.email);
const SENHA = 'senha-de-teste-123';
const CPF = '529.982.247-25'; // CPF de teste válido (não é de uma pessoa real) — usado só pela pessoa A
const CPF_B = '111.444.777-35'; // outro CPF de teste válido, para a pessoa B

const body = ({ email, username, cpf = CPF }) => ({
  nome: 'Teste',
  sobrenome: 'Administrador',
  username,
  cpf,
  data_nascimento: '2000-05-17',
  email,
  senha: SENHA,
});

// Apaga SOMENTE o que o teste criou (ordem por causa das chaves estrangeiras).
async function cleanup() {
  await prisma.adm.deleteMany({ where: { usuario: { email: { in: TEST_EMAILS } } } });
  await prisma.usuario.deleteMany({ where: { email: { in: TEST_EMAILS } } });
}

// Confere que uma chamada falha com o AppError esperado (e, se pedido, os campos marcados).
async function expectError(promise, status, code, fields) {
  try {
    await promise;
  } catch (err) {
    assert.ok(err instanceof AppError, `esperava AppError, veio: ${err}`);
    assert.equal(err.status, status);
    assert.equal(err.code, code);
    if (fields) assert.deepEqual(Object.keys(err.fields ?? {}).sort(), [...fields].sort());
    return;
  }
  assert.fail(`deveria ter falhado com ${code}`);
}

try {
  await cleanup(); // garante começar limpo

  console.log('1) Cadastrando o administrador A...');
  const a = await createAdmin(validateAlunoInput(body(people.a)));
  assert.deepEqual(Object.keys(a).sort(), ['desativada', 'email', 'id', 'imagem', 'nome', 'principal', 'sobrenome', 'username']);
  assert.equal(a.username, people.a.username);
  console.log(`   OK: id ${a.id}, resposta sem CPF e sem senha.`);

  console.log('2) Conferindo o que foi gravado no banco...');
  const row = await prisma.usuario.findUnique({
    where: { email: people.a.email },
    select: { tipo_usuario: true, cpf: true, senha: true, adm: { select: { USUARIO_idUSUARIO: true } }, aluno: { select: { status: true } } },
  });
  assert.equal(row.tipo_usuario, 'ADM');
  assert.ok(row.adm, 'deve existir a linha em adm');
  assert.equal(row.aluno, null, 'não pode existir linha em aluno');
  assert.ok(row.cpf.startsWith('$argon2') && row.senha.startsWith('$argon2'), 'CPF e senha devem ser hash Argon2');
  assert.ok(!row.cpf.includes('52998224725') && !row.senha.includes(SENHA));
  assert.ok(await argon2.verify(row.senha, SENHA), 'a senha deve conferir com o hash');
  assert.ok(await argon2.verify(row.cpf, '52998224725'), 'o CPF deve conferir com o hash');
  console.log('   OK: perfil ADM, linha em adm, CPF e senha em hash Argon2.');

  console.log('3) O novo administrador consegue entrar (login com e-mail e senha)...');
  const session = await login({ email: people.a.email, senha: SENHA });
  assert.equal(session.user.tipo_usuario, 'ADM');
  assert.equal(session.regraPendente, null, 'administrador não passa pelo aceite da regra');
  await expectError(login({ email: people.a.email, senha: 'senha-errada-123' }), 401, 'INVALID_CREDENTIALS');
  console.log('   OK: login certo entra; senha errada é recusada.');

  console.log('4) Ele aparece na lista de administradores (sem dados sensíveis)...');
  const list = await listAdmins();
  const found = list.find((admin) => admin.id === a.id);
  assert.ok(found, 'A deve estar na lista');
  assert.deepEqual(Object.keys(found).sort(), ['desativada', 'email', 'id', 'imagem', 'nome', 'principal', 'sobrenome', 'username']);
  console.log(`   OK: ${list.length} administrador(es) na lista.`);

  console.log('5) E-mail e/ou nome de usuário repetidos devem ser recusados (409)...');
  await expectError(createAdmin(validateAlunoInput(body({ email: people.a.email, username: people.b.username }))), 409, 'EMAIL_ALREADY_EXISTS', ['email']);
  await expectError(createAdmin(validateAlunoInput(body({ email: people.b.email, username: people.a.username }))), 409, 'USERNAME_ALREADY_EXISTS', ['username']);
  await expectError(createAdmin(validateAlunoInput(body(people.a))), 409, 'EMAIL_ALREADY_EXISTS', ['email', 'username']);
  assert.equal(await prisma.usuario.count({ where: { email: { in: TEST_EMAILS } } }), 1, 'nada novo pode ter sido gravado');
  console.log('   OK: 3 conflitos recusados, com o campo certo marcado.');

  console.log('6) CPF repetido é recusado (409 genérico); um tipo_usuario enviado pelo cliente é ignorado...');
  await expectError(createAdmin(validateAlunoInput(body(people.b))), 409, 'REGISTRATION_NOT_POSSIBLE', []);
  assert.equal(await prisma.usuario.count({ where: { email: people.b.email } }), 0, 'nada pode ter sido gravado');
  const b = await createAdmin(validateAlunoInput({ ...body({ ...people.b, cpf: CPF_B }), tipo_usuario: 'ALUNO' }));
  const rowB = await prisma.usuario.findUnique({ where: { email: people.b.email }, select: { tipo_usuario: true, cpf: true, adm: true } });
  assert.equal(rowB.tipo_usuario, 'ADM');
  assert.ok(rowB.adm);
  console.log(`   OK: CPF repetido recusado; administrador B (id ${b.id}) criado com outro CPF; perfil continua ADM.`);

  console.log('7) Dados inválidos são recusados pela validação (400)...');
  for (const bad of [{ cpf: '111.111.111-11' }, { senha: 'curta' }, { username: 'admin' }, { email: 'sem-arroba' }]) {
    assert.throws(
      () => validateAlunoInput({ ...body({ email: 'x@example.com', username: 'teste.adm.x' }), ...bad }),
      (err) => err instanceof AppError && err.status === 400 && Boolean(err.fields),
    );
  }
  console.log('   OK: CPF inválido, senha curta, usuário reservado e e-mail inválido recusados.');

  console.log('\nTudo certo!');
} catch (err) {
  console.error('\nFALHOU:', err.message);
  process.exitCode = 1;
} finally {
  console.log('\nLimpando os dados de teste...');
  try {
    await cleanup();
    console.log('Limpeza concluída.');
  } catch (cleanupError) {
    console.error('ATENÇÃO: a limpeza falhou:', cleanupError.message);
    process.exitCode = 1;
  }
  await prisma.$disconnect();
}
