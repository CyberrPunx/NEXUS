// TESTE MANUAL de "Conta e segurança" (usa o banco de verdade).
// Cria 2 administradores de TESTE (@example.com), troca nome de usuário, e-mail e senha,
// confere o login depois de cada troca e APAGA só o que foi criado por ele.
// Rode com:  node scripts/try-conta-service.js
import assert from 'node:assert/strict';
import { prisma } from '../src/lib/prisma.js';
import { createAdmin } from '../src/services/administradores.service.js';
import { login } from '../src/services/auth.service.js';
import { changeEmail, changePassword, changeUsername } from '../src/services/conta.service.js';
import { AppError } from '../src/utils/AppError.js';
import { validateAlunoInput } from '../src/validators/aluno.validator.js';
import { proximoCpf } from './lib/cpfsDeTeste.js';

const EMAILS = {
  a: 'teste.nexus.conta.a@example.com',
  a2: 'teste.nexus.conta.a2@example.com', // novo e-mail do A
  b: 'teste.nexus.conta.b@example.com',
};
const USERNAMES = ['teste.conta.a', 'teste.conta.a2', 'teste.conta.b'];
const SENHA = 'senha-de-teste-123';
const SENHA_NOVA = 'outra-senha-de-teste-456';

const body = (email, username) => ({
  nome: 'Teste',
  sobrenome: 'Conta',
  username,
  cpf: proximoCpf(), // CPF de teste válido (não é de pessoa real)
  data_nascimento: '2000-05-17',
  email,
  senha: SENHA,
});

// Apaga SOMENTE o que o teste criou (ordem por causa das chaves estrangeiras).
async function cleanup() {
  const where = { OR: [{ email: { in: Object.values(EMAILS) } }, { username: { in: USERNAMES } }] };
  await prisma.adm.deleteMany({ where: { usuario: where } });
  await prisma.usuario.deleteMany({ where });
}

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
  await cleanup();

  console.log('1) Criando as contas de teste A e B...');
  const a = await createAdmin(validateAlunoInput(body(EMAILS.a, USERNAMES[0])));
  const b = await createAdmin(validateAlunoInput(body(EMAILS.b, USERNAMES[2])));
  console.log(`   OK: A = id ${a.id}, B = id ${b.id}.`);

  console.log('2) Trocando o nome de usuário de A...');
  const r1 = await changeUsername(a.id, { username: USERNAMES[1] });
  assert.equal(r1.username, USERNAMES[1]);
  assert.deepEqual(Object.keys(r1).sort(), ['email', 'id', 'imagem', 'nome', 'sobrenome', 'tipo_usuario', 'username']);
  await expectError(changeUsername(a.id, { username: USERNAMES[1] }), 400, 'USERNAME_UNCHANGED', ['username']);
  await expectError(changeUsername(a.id, { username: USERNAMES[2] }), 409, 'USERNAME_ALREADY_EXISTS', ['username']);
  console.log('   OK: trocou; igual ao atual = 400; nome de B = 409.');

  console.log('3) Trocando o e-mail de A (exige a senha atual)...');
  await expectError(changeEmail(a.id, { email: EMAILS.a2, senhaAtual: 'senha-errada-999' }), 400, 'WRONG_PASSWORD', ['senhaAtual']);
  await expectError(changeEmail(a.id, { email: EMAILS.b, senhaAtual: SENHA }), 409, 'EMAIL_ALREADY_EXISTS', ['email']);
  const r2 = await changeEmail(a.id, { email: EMAILS.a2, senhaAtual: SENHA });
  assert.equal(r2.email, EMAILS.a2);
  await expectError(login({ email: EMAILS.a, senha: SENHA }), 401, 'INVALID_CREDENTIALS');
  assert.equal((await login({ email: EMAILS.a2, senha: SENHA })).user.id, a.id);
  console.log('   OK: senha errada = 400; e-mail de B = 409; depois da troca só o e-mail novo entra.');

  console.log('4) Trocando a senha de A...');
  await expectError(changePassword(a.id, { senhaAtual: 'senha-errada-999', novaSenha: SENHA_NOVA }), 400, 'WRONG_PASSWORD', ['senhaAtual']);
  await expectError(changePassword(a.id, { senhaAtual: SENHA, novaSenha: SENHA }), 400, 'PASSWORD_UNCHANGED', ['novaSenha']);
  await changePassword(a.id, { senhaAtual: SENHA, novaSenha: SENHA_NOVA });
  const row = await prisma.usuario.findUnique({ where: { idUSUARIO: a.id }, select: { senha: true } });
  assert.ok(row.senha.startsWith('$argon2') && !row.senha.includes(SENHA_NOVA), 'a senha deve ser hash Argon2');
  await expectError(login({ email: EMAILS.a2, senha: SENHA }), 401, 'INVALID_CREDENTIALS');
  assert.equal((await login({ email: EMAILS.a2, senha: SENHA_NOVA })).user.id, a.id);
  console.log('   OK: hash Argon2; a senha antiga não entra mais, a nova entra.');

  console.log('5) Conferindo que B não foi afetado...');
  const loginB = await login({ email: EMAILS.b, senha: SENHA });
  assert.equal(loginB.user.username, USERNAMES[2]);
  console.log('   OK: B continua com o mesmo usuário, e-mail e senha.');

  console.log('\nTudo certo: troca de usuário, e-mail e senha funcionando no banco real.');
} catch (err) {
  console.error('\nFALHOU:', err);
  process.exitCode = 1;
} finally {
  await cleanup();
  console.log('Dados de teste removidos.');
  await prisma.$disconnect();
}
