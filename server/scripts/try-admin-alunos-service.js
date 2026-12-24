// TESTE MANUAL de Administração > Alunos (usa o banco de verdade).
// Cria 1 administrador e 2 alunos de TESTE (@example.com), lista, suspende e reativa,
// confere o login e as linhas de moderação, e APAGA só o que foi criado por ele.
// Rode com:  node scripts/try-admin-alunos-service.js
import assert from 'node:assert/strict';
import { prisma } from '../src/lib/prisma.js';
import { createAdmin } from '../src/services/administradores.service.js';
import { listStudents, reactivateStudent, suspendStudent } from '../src/services/adminAlunos.service.js';
import { createAluno } from '../src/services/alunos.service.js';
import { login } from '../src/services/auth.service.js';
import { AppError } from '../src/utils/AppError.js';
import { validateAlunoInput } from '../src/validators/aluno.validator.js';
import { validateStudentListQuery } from '../src/validators/adminAlunos.validator.js';
import { proximoCpf } from './lib/cpfsDeTeste.js';

const EMAILS = ['teste.nexus.mod.adm@example.com', 'teste.nexus.mod.a@example.com', 'teste.nexus.mod.b@example.com'];
const USERNAMES = ['teste.mod.adm', 'teste.mod.a', 'teste.mod.b'];
const SENHA = 'senha-de-teste-123';
const J = 'Justificativa de teste com tamanho suficiente.';

const body = (nome, email, username) => ({
  nome,
  sobrenome: 'ModeracaoTeste',
  username,
  cpf: proximoCpf(), // CPF de teste válido (não é de pessoa real)
  data_nascimento: '2000-05-17',
  email,
  senha: SENHA,
});

// Apaga SOMENTE o que o teste criou (ordem por causa das chaves estrangeiras).
async function cleanup() {
  const where = { OR: [{ email: { in: EMAILS } }, { username: { in: USERNAMES } }] };
  const ids = (await prisma.usuario.findMany({ where, select: { idUSUARIO: true } })).map((u) => u.idUSUARIO);
  await prisma.moderar_usuario.deleteMany({ where: { OR: [{ ALUNO_USUARIO_idUSUARIO: { in: ids } }, { ADM_USUARIO_idUSUARIO: { in: ids } }] } });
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

const query = (o) => validateStudentListQuery(o);
const usernames = async (o) => (await listStudents(query(o))).alunos.map((a) => a.username);

try {
  await cleanup();

  console.log('1) Criando 1 administrador e 2 alunos de teste...');
  const adm = await createAdmin(validateAlunoInput(body('Admin', EMAILS[0], USERNAMES[0])));
  await createAluno(validateAlunoInput(body('Ana', EMAILS[1], USERNAMES[1])));
  await createAluno(validateAlunoInput(body('Bia', EMAILS[2], USERNAMES[2])));
  const [a, b] = await Promise.all(USERNAMES.slice(1).map((u) => prisma.usuario.findUnique({ where: { username: u }, select: { idUSUARIO: true } })));
  console.log(`   OK: admin id ${adm.id}, alunos ${a.idUSUARIO} e ${b.idUSUARIO}.`);

  console.log('2) Listando e buscando...');
  assert.deepEqual(await usernames({ busca: 'moderacaoteste' }), USERNAMES.slice(1)); // só os 2 alunos, admin fora, ordem Ana, Bia
  assert.deepEqual(await usernames({ busca: 'ana moderacao' }), [USERNAMES[1]]);
  assert.deepEqual(await usernames({ busca: 'moderacaoteste', status: 'SUSPENSO' }), []);
  console.log('   OK: administrador não aparece; busca por nome/sobrenome e por status funcionam.');

  console.log('3) Suspendendo a Ana...');
  const s = await suspendStudent({ adminId: adm.id, alunoId: a.idUSUARIO, justificativa: J });
  assert.equal(s.status, 'SUSPENSO');
  assert.equal(s.suspensao.justificativa, J);
  assert.equal(s.suspensao.por.username, USERNAMES[0]);
  await expectError(suspendStudent({ adminId: adm.id, alunoId: a.idUSUARIO, justificativa: J }), 409, 'STUDENT_ALREADY_SUSPENDED');
  await expectError(suspendStudent({ adminId: adm.id, alunoId: adm.id, justificativa: J }), 404, 'STUDENT_NOT_FOUND'); // administrador não é aluno
  await expectError(login({ email: EMAILS[1], senha: SENHA }), 403, 'ACCOUNT_SUSPENDED');
  const rows = await prisma.moderar_usuario.findMany({ where: { ALUNO_USUARIO_idUSUARIO: a.idUSUARIO } });
  assert.equal(rows.length, 1);
  assert.equal(rows[0].ADM_USUARIO_idUSUARIO, adm.id);
  assert.equal(rows[0].justificativa, J);
  assert.deepEqual(await usernames({ busca: 'moderacaoteste', status: 'SUSPENSO' }), [USERNAMES[1]]);
  console.log('   OK: status mudou, 1 linha de moderação, login da Ana barrado (ACCOUNT_SUSPENDED), 2ª suspensão = 409, admin = 404.');

  console.log('4) Reativando a Ana...');
  const r = await reactivateStudent({ adminId: adm.id, alunoId: a.idUSUARIO, justificativa: 'Reativada após conversa com a aluna.' });
  assert.equal(r.status, 'ATIVO');
  assert.equal(r.suspensao, null);
  await expectError(reactivateStudent({ adminId: adm.id, alunoId: a.idUSUARIO, justificativa: J }), 409, 'STUDENT_ALREADY_ACTIVE');
  try {
    await login({ email: EMAILS[1], senha: SENHA });
  } catch (err) {
    // Sem regra da comunidade cadastrada o login do aluno responde 503; o importante é NÃO ser mais "suspenso".
    assert.ok(err instanceof AppError && err.code === 'COMMUNITY_RULE_UNAVAILABLE', `login deveria liberar, veio: ${err}`);
  }
  const total = await prisma.moderar_usuario.count({ where: { ALUNO_USUARIO_idUSUARIO: a.idUSUARIO } });
  assert.equal(total, 2, 'suspensão + reativação = 2 linhas');
  console.log('   OK: status ATIVO, login não é mais barrado por suspensão, 2 linhas no total (a antiga é mantida).');

  console.log('5) Conferindo que a Bia não foi afetada...');
  assert.deepEqual(await usernames({ busca: 'moderacaoteste', status: 'ATIVO' }), USERNAMES.slice(1));
  assert.equal(await prisma.moderar_usuario.count({ where: { ALUNO_USUARIO_idUSUARIO: b.idUSUARIO } }), 0);
  console.log('   OK: Bia continua ativa e sem nenhuma linha de moderação.');

  console.log('\nTudo certo: listar, suspender e reativar funcionando no banco real.');
} catch (err) {
  console.error('\nFALHOU:', err);
  process.exitCode = 1;
} finally {
  await cleanup();
  console.log('Dados de teste removidos.');
  await prisma.$disconnect();
}
