// TESTE MANUAL de desativação e reativação de contas (usa o banco de verdade).
// Cria 1 aluno e 2 administradores de TESTE (@example.com), desativa e reativa, confere login, sessão,
// busca e as regras dos administradores, e APAGA só o que criou.
// Rode com:  node scripts/try-desativacao-service.js
import assert from 'node:assert/strict';
import { prisma } from '../src/lib/prisma.js';
import { createAdmin, getPrimaryAdminId, listAdmins, setAdminDeactivated } from '../src/services/administradores.service.js';
import { createAluno } from '../src/services/alunos.service.js';
import { getSessionState, login, reactivateAccount } from '../src/services/auth.service.js';
import { searchUsers } from '../src/services/busca.service.js';
import { deactivateOwnAccount } from '../src/services/conta.service.js';
import { acceptCurrentRule, getCurrentRule } from '../src/services/regraComunidade.service.js';
import { AppError } from '../src/utils/AppError.js';
import { ACCESS } from '../src/utils/access.js';
import { validateAlunoInput } from '../src/validators/aluno.validator.js';
import { proximoCpf } from './lib/cpfsDeTeste.js';

const EMAILS = ['teste.nexus.desativ.aluno@example.com', 'teste.nexus.desativ.a@example.com', 'teste.nexus.desativ.b@example.com'];
const USERNAMES = ['teste.desativ.aluno', 'teste.desativ.a', 'teste.desativ.b'];
const SENHA = 'senha-de-teste-123';

const body = (nome, email, username) => ({
  nome,
  sobrenome: 'Desativacao',
  username,
  cpf: proximoCpf(), // CPF de teste válido (não é de pessoa real)
  data_nascimento: '2000-05-17',
  email,
  senha: SENHA,
});

let tempRuleId = null; // regra criada só para o teste (se o banco ainda não tinha nenhuma)

// Apaga SOMENTE o que o teste criou (ordem por causa das chaves estrangeiras).
async function cleanup() {
  const where = { OR: [{ email: { in: EMAILS } }, { username: { in: USERNAMES } }] };
  const ids = (await prisma.usuario.findMany({ where, select: { idUSUARIO: true } })).map((u) => u.idUSUARIO);
  await prisma.aceita_regra.deleteMany({ where: { ALUNO_USUARIO_idUSUARIO: { in: ids } } });
  if (tempRuleId) await prisma.regra_comunidade.deleteMany({ where: { idREGRA_COMUNIDADE: tempRuleId } });
  await prisma.aluno.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.adm.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.usuario.deleteMany({ where: { idUSUARIO: { in: ids } } });
}

async function expectError(promise, status, code) {
  try {
    await promise;
  } catch (err) {
    assert.ok(err instanceof AppError, `esperava AppError, veio: ${err}`);
    assert.equal(err.status, status);
    assert.equal(err.code, code);
    return;
  }
  assert.fail(`deveria ter falhado com ${code}`);
}

const statusConta = async (id) => (await prisma.usuario.findUnique({ where: { idUSUARIO: id }, select: { status_conta: true } })).status_conta;

try {
  await cleanup();

  console.log('1) Criando 1 aluno e 2 administradores de teste...');
  const adminA = await createAdmin(validateAlunoInput(body('Adm A', EMAILS[1], USERNAMES[1])));
  const adminB = await createAdmin(validateAlunoInput(body('Adm B', EMAILS[2], USERNAMES[2])));
  await createAluno(validateAlunoInput(body('Aluno', EMAILS[0], USERNAMES[0])));
  const aluno = await prisma.usuario.findUnique({ where: { username: USERNAMES[0] }, select: { idUSUARIO: true } });
  let regra = await getCurrentRule();
  if (!regra) {
    regra = await prisma.regra_comunidade.create({
      data: { texto_regra: 'Regra de teste', data: new Date(Math.floor(Date.now() / 1000) * 1000), ADM_USUARIO_idUSUARIO: adminA.id },
    });
    tempRuleId = regra.idREGRA_COMUNIDADE;
  }
  await acceptCurrentRule(aluno.idUSUARIO, regra.idREGRA_COMUNIDADE);
  assert.equal(await statusConta(aluno.idUSUARIO), 'ATIVA');
  assert.equal((await login({ email: EMAILS[0], senha: SENHA })).user.id, aluno.idUSUARIO);
  console.log(`   OK: aluno ${aluno.idUSUARIO}, administradores ${adminA.id} e ${adminB.id}; contas nascem ATIVA.`);

  console.log('2) Aluno desativa a própria conta...');
  await expectError(deactivateOwnAccount(aluno.idUSUARIO, { senhaAtual: 'senha-errada-999' }), 400, 'WRONG_PASSWORD');
  assert.equal(await statusConta(aluno.idUSUARIO), 'ATIVA');
  await deactivateOwnAccount(aluno.idUSUARIO, { senhaAtual: SENHA });
  assert.equal(await statusConta(aluno.idUSUARIO), 'DESATIVADA');
  await expectError(login({ email: EMAILS[0], senha: SENHA }), 403, 'ACCOUNT_DEACTIVATED');
  await expectError(login({ email: EMAILS[0], senha: 'senha-errada-999' }), 401, 'INVALID_CREDENTIALS');
  assert.equal((await getSessionState(aluno.idUSUARIO)).access, ACCESS.DEACTIVATED);
  console.log('   OK: senha errada não desativa; desativada, o login diz "desativada" (só com a senha certa) e a sessão é barrada.');

  console.log('3) Conta desativada some das pesquisas...');
  const found = await searchUsers(adminA.id, { termos: ['desativacao'], pagina: 1 });
  assert.ok(!found.usuarios.some((u) => u.username === USERNAMES[0]), 'o aluno desativado não pode aparecer na busca');
  assert.ok(found.usuarios.some((u) => u.username === USERNAMES[2]), 'administrador ativo continua aparecendo');
  console.log('   OK: o aluno desativado não aparece na busca de perfis.');

  console.log('4) Aluno reativa a conta (entra direto)...');
  await expectError(reactivateAccount({ email: EMAILS[0], senha: 'senha-errada-999' }), 401, 'INVALID_CREDENTIALS');
  assert.equal(await statusConta(aluno.idUSUARIO), 'DESATIVADA');
  const back = await reactivateAccount({ email: EMAILS[0], senha: SENHA });
  assert.equal(back.user.id, aluno.idUSUARIO);
  assert.equal(await statusConta(aluno.idUSUARIO), 'ATIVA');
  await expectError(reactivateAccount({ email: EMAILS[0], senha: SENHA }), 409, 'ACCOUNT_NOT_DEACTIVATED');
  const again = await searchUsers(adminA.id, { termos: ['desativacao'], pagina: 1 });
  assert.ok(again.usuarios.some((u) => u.username === USERNAMES[0]), 'depois de reativar, o aluno volta a aparecer');
  console.log('   OK: senha errada não reativa; reativou, entrou e voltou a aparecer na busca.');

  console.log('5) Regras dos administradores...');
  await expectError(deactivateOwnAccount(adminA.id, { senhaAtual: SENHA }), 403, 'ADMIN_CANNOT_DEACTIVATE_SELF');
  const principal = await getPrimaryAdminId();
  // O principal é quem tem nivel PRINCIPAL (criado por `npm run admin:create`), não o de menor id.
  // Os administradores criados pelo sistema são sempre COMUM.
  if (principal === null) {
    console.log('   (este banco ainda não tem administrador principal: a proteção do principal não foi exercitada)');
  } else {
    assert.ok(principal !== adminA.id && principal !== adminB.id, 'administradores criados pelo serviço nunca são o principal');
    await expectError(setAdminDeactivated(principal, true), 403, 'PRIMARY_ADMIN_PROTECTED');
  }
  await expectError(setAdminDeactivated(aluno.idUSUARIO, true), 404, 'ADMIN_NOT_FOUND');
  const off = await setAdminDeactivated(adminB.id, true);
  assert.equal(off.desativada, true);
  await expectError(login({ email: EMAILS[2], senha: SENHA }), 403, 'ADMIN_ACCOUNT_DEACTIVATED');
  await expectError(reactivateAccount({ email: EMAILS[2], senha: SENHA }), 403, 'ADMIN_ACCOUNT_DEACTIVATED');
  assert.equal(await statusConta(adminB.id), 'DESATIVADA');
  assert.equal((await getSessionState(adminB.id)).access, ACCESS.ADMIN_DEACTIVATED);
  const list = await listAdmins();
  if (principal !== null) assert.equal(list.find((a) => a.id === principal).principal, true);
  assert.equal(list.find((a) => a.id === adminA.id).principal, false, 'administrador criado pelo serviço é COMUM');
  assert.equal(list.find((a) => a.id === adminB.id).desativada, true);
  const on = await setAdminDeactivated(adminB.id, false);
  assert.equal(on.desativada, false);
  assert.equal((await login({ email: EMAILS[2], senha: SENHA })).user.id, adminB.id);
  console.log('   OK: administrador não desativa a si; o principal não é desativado; desativado não entra nem se reativa sozinho; reativado entra.');

  console.log('\nTudo certo: desativação e reativação de contas funcionando no banco real.');
} catch (err) {
  console.error('\nFALHOU:', err);
  process.exitCode = 1;
} finally {
  await cleanup();
  console.log('Dados de teste removidos.');
  await prisma.$disconnect();
}
