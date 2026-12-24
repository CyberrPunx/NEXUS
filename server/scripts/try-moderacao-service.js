// TESTE MANUAL da etapa 5 (coluna `acao` + Histórico de moderação) no banco de verdade.
// Cria 1 administrador, 1 aluno e 1 postagem de TESTE (@example.com), suspende e reativa o aluno e a postagem,
// confere que cada linha gravou a `acao` certa, confere o histórico (ordem, filtros, paginação) e
// APAGA só o que foi criado por ele.
// Rode com:  node scripts/try-moderacao-service.js
import assert from 'node:assert/strict';
import { prisma } from '../src/lib/prisma.js';
import { createAdmin } from '../src/services/administradores.service.js';
import { reactivateStudent, suspendStudent } from '../src/services/adminAlunos.service.js';
import { reactivatePost, suspendPost } from '../src/services/adminPostagens.service.js';
import { listModerationHistory } from '../src/services/adminModeracao.service.js';
import { createAluno } from '../src/services/alunos.service.js';
import { validateAlunoInput } from '../src/validators/aluno.validator.js';
import { validateHistoryQuery } from '../src/validators/adminModeracao.validator.js';
import { proximoCpf } from './lib/cpfsDeTeste.js';

const EMAILS = ['teste.nexus.hist.adm@example.com', 'teste.nexus.hist.a@example.com'];
const USERNAMES = ['teste.hist.adm', 'teste.hist.a'];
const SENHA = 'senha-de-teste-123';

const body = (nome, email, username) => ({
  nome,
  sobrenome: 'HistoricoTeste',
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
  const postIds = (await prisma.postagem.findMany({ where: { USUARIO_idUSUARIO: { in: ids } }, select: { idPOSTAGEM: true } })).map((p) => p.idPOSTAGEM);
  await prisma.modera_postagem.deleteMany({ where: { OR: [{ ADM_USUARIO_idUSUARIO: { in: ids } }, { POSTAGEM_idPOSTAGEM: { in: postIds } }] } });
  await prisma.postagem.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.moderar_usuario.deleteMany({ where: { OR: [{ ALUNO_USUARIO_idUSUARIO: { in: ids } }, { ADM_USUARIO_idUSUARIO: { in: ids } }] } });
  await prisma.aluno.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.adm.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.usuario.deleteMany({ where: { idUSUARIO: { in: ids } } });
}

const J = (n) => `Justificativa de teste número ${n} com tamanho suficiente.`;
const history = (o = {}) => listModerationHistory(validateHistoryQuery(o));
// O banco guarda a data só em segundos (DATETIME). Sem uma pausa, as 4 ações cairiam no mesmo segundo e a ordem
// entre alunos e postagens seria um empate. Na vida real isso não importa; no teste, esperamos 1,1 s entre as ações.
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

try {
  await cleanup();

  console.log('1) Criando 1 administrador, 1 aluno e 1 postagem de teste...');
  const adm = await createAdmin(validateAlunoInput(body('Admin', EMAILS[0], USERNAMES[0])));
  await createAluno(validateAlunoInput(body('Ana', EMAILS[1], USERNAMES[1])));
  const ana = await prisma.usuario.findUnique({ where: { username: USERNAMES[1] }, select: { idUSUARIO: true } });
  const post = await prisma.postagem.create({
    data: { conteudo: 'Postagem de teste da etapa 5', data_criacao: new Date(), status: 'DISPONIVEL', USUARIO_idUSUARIO: ana.idUSUARIO },
  });
  console.log(`   OK: admin ${adm.id}, aluno ${ana.idUSUARIO}, postagem ${post.idPOSTAGEM}.`);

  console.log('2) Suspendendo e reativando o aluno e a postagem (4 ações, com pausa de 1,1 s entre elas)...');
  await suspendStudent({ adminId: adm.id, alunoId: ana.idUSUARIO, justificativa: J(1) });
  await sleep(1100);
  await reactivateStudent({ adminId: adm.id, alunoId: ana.idUSUARIO, justificativa: J(2) });
  await sleep(1100);
  await suspendPost({ adminId: adm.id, postId: post.idPOSTAGEM, justificativa: J(3) });
  await sleep(1100);
  await reactivatePost({ adminId: adm.id, postId: post.idPOSTAGEM, justificativa: J(4) });
  console.log('   OK: as 4 ações funcionaram.');

  console.log('3) Conferindo a coluna `acao` direto nas tabelas...');
  const mu = await prisma.moderar_usuario.findMany({ where: { ALUNO_USUARIO_idUSUARIO: ana.idUSUARIO }, orderBy: { idMODERAR_USUARIO: 'asc' }, select: { acao: true } });
  const mp = await prisma.modera_postagem.findMany({ where: { POSTAGEM_idPOSTAGEM: post.idPOSTAGEM }, orderBy: { idMODERA_POSTAGEM: 'asc' }, select: { acao: true } });
  assert.deepEqual(mu.map((x) => x.acao), ['SUSPENDER', 'REATIVAR']);
  assert.deepEqual(mp.map((x) => x.acao), ['SUSPENDER', 'REATIVAR']);
  console.log('   OK: aluno = SUSPENDER, REATIVAR; postagem = SUSPENDER, REATIVAR.');

  console.log('4) Conferindo o histórico...');
  const mine = (r) => r.registros.filter((x) => x.por?.username === USERNAMES[0]);
  const all = mine(await history());
  assert.equal(all.length, 4);
  assert.deepEqual(all.map((x) => `${x.tipo}:${x.acao}`), ['POSTAGEM:REATIVAR', 'POSTAGEM:SUSPENDER', 'ALUNO:REATIVAR', 'ALUNO:SUSPENDER']); // mais recente primeiro
  assert.equal(all[0].justificativa, J(4));
  assert.equal(all[0].alvo.autor.username, USERNAMES[1]);
  assert.equal(all[0].alvo.trecho, 'Postagem de teste da etapa 5');
  assert.equal(all[3].alvo.username, USERNAMES[1]);
  const students = mine(await history({ tipo: 'ALUNO' }));
  assert.equal(students.length, 2);
  assert.ok(students.every((x) => x.tipo === 'ALUNO'));
  const reactivations = mine(await history({ acao: 'REATIVAR' }));
  assert.equal(reactivations.length, 2);
  assert.ok(reactivations.every((x) => x.acao === 'REATIVAR'));
  const json = JSON.stringify(await history());
  assert.ok(!json.includes('@example.com') && !json.includes('"cpf"') && !json.includes('"senha"'), 'vazou dado sensível');
  const p1 = await history({ pagina: 1 });
  assert.ok(p1.registros.length <= 20 && p1.total >= 4 && p1.porPagina === 20);
  console.log('   OK: ordem, filtros por tipo e por ação, campos e sem dados sensíveis.');

  console.log('\nTudo certo: a coluna `acao` e o Histórico de moderação funcionam no banco real.');
} catch (err) {
  console.error('\nFALHOU:', err);
  process.exitCode = 1;
} finally {
  await cleanup();
  console.log('Dados de teste removidos.');
  await prisma.$disconnect();
}
