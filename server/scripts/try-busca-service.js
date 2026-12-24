// TESTE MANUAL da Busca de perfis no banco de verdade.
// Cria 1 administrador e 2 alunos de TESTE (@example.com), faz a Ana seguir o Bruno, suspende o Bruno
// e confere o que a busca da Ana devolve (aluno suspenso NÃO aparece; ordem, @usuário, várias palavras, "seguindo", paginação).
// APAGA só o que foi criado por ele.
// Rode com:  node scripts/try-busca-service.js
import assert from 'node:assert/strict';
import { prisma } from '../src/lib/prisma.js';
import { createAdmin } from '../src/services/administradores.service.js';
import { reactivateStudent, suspendStudent } from '../src/services/adminAlunos.service.js';
import { createAluno } from '../src/services/alunos.service.js';
import { searchUsers } from '../src/services/busca.service.js';
import { followUser } from '../src/services/usuarios.service.js';
import { validateAlunoInput } from '../src/validators/aluno.validator.js';
import { validateUserSearchQuery } from '../src/validators/busca.validator.js';

const EMAILS = ['teste.nexus.busca.zelda@example.com', 'teste.nexus.busca.ana@example.com', 'teste.nexus.busca.bruno@example.com'];
const USERNAMES = ['teste.busca.zelda', 'teste.busca.ana', 'teste.busca.bruno'];
const SENHA = 'senha-de-teste-123';

const body = (nome, email, username, cpf) => ({
  nome,
  sobrenome: 'BuscaTeste',
  username,
  cpf, // CPFs de teste válidos (não são de pessoas reais)
  data_nascimento: '2000-05-17',
  email,
  senha: SENHA,
});

// Apaga SOMENTE o que o teste criou (ordem por causa das chaves estrangeiras).
async function cleanup() {
  const where = { OR: [{ email: { in: EMAILS } }, { username: { in: USERNAMES } }] };
  const ids = (await prisma.usuario.findMany({ where, select: { idUSUARIO: true } })).map((u) => u.idUSUARIO);
  await prisma.usuario_seguindo.deleteMany({ where: { OR: [{ USUARIO_id_seguidor: { in: ids } }, { USUARIO_id_seguido: { in: ids } }] } });
  await prisma.moderar_usuario.deleteMany({ where: { OR: [{ ALUNO_USUARIO_idUSUARIO: { in: ids } }, { ADM_USUARIO_idUSUARIO: { in: ids } }] } });
  await prisma.aluno.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.adm.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.usuario.deleteMany({ where: { idUSUARIO: { in: ids } } });
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// Na API real a query chega como texto (?pagina=2), então a página também vai como texto.
const search = (userId, q, pagina) =>
  searchUsers(userId, validateUserSearchQuery({ q, pagina: pagina === undefined ? undefined : String(pagina) }));

try {
  await cleanup();

  console.log('1) Criando 1 administradora (Zelda) e 2 alunos (Ana e Bruno) de teste...');
  const zelda = await createAdmin(validateAlunoInput(body('Zelda', EMAILS[0], USERNAMES[0], '529.982.247-25')));
  await createAluno(validateAlunoInput(body('Ana', EMAILS[1], USERNAMES[1], '111.444.777-35')));
  await createAluno(validateAlunoInput(body('Bruno', EMAILS[2], USERNAMES[2], '123.456.789-09')));
  const find = (username) => prisma.usuario.findUnique({ where: { username }, select: { idUSUARIO: true } });
  const ana = (await find(USERNAMES[1])).idUSUARIO;
  const bruno = (await find(USERNAMES[2])).idUSUARIO;
  console.log(`   OK: administradora ${zelda.id}, Ana ${ana}, Bruno ${bruno}.`);

  console.log('2) Ana segue o Bruno e, depois, o Bruno é suspenso...');
  await followUser(ana, bruno);
  await suspendStudent({ adminId: zelda.id, alunoId: bruno, justificativa: 'Justificativa de teste com tamanho suficiente.' });
  console.log('   OK.');

  console.log('3) Busca da Ana por "buscateste" (sobrenome em comum), com o Bruno suspenso...');
  const r = await search(ana, 'buscateste');
  assert.deepEqual(r.usuarios.map((x) => x.username), [USERNAMES[0]]); // só a Zelda: o Bruno está suspenso e a Ana não aparece para si mesma
  assert.equal(r.temMais, false);
  const [z] = r.usuarios;
  assert.deepEqual([z.seguindo, z.tipo_usuario], [false, 'ADM']);
  assert.ok(!('suspenso' in z));
  const json = JSON.stringify(r);
  assert.ok(!json.includes('@example.com') && !json.includes('"cpf"') && !json.includes('"senha"'), 'vazou dado sensível');
  assert.deepEqual((await search(ana, `@${USERNAMES[2]}`)).usuarios, []); // o suspenso não aparece nem pelo @usuário
  assert.deepEqual((await search(ana, 'bruno buscateste')).usuarios, []);
  console.log('   OK: só a Zelda (administradora); o Bruno suspenso não aparece; sem dados sensíveis.');

  console.log('4) Reativando o Bruno e buscando de novo...');
  await sleep(1100);
  await reactivateStudent({ adminId: zelda.id, alunoId: bruno, justificativa: 'Reativação de teste com tamanho suficiente.' });
  const r2 = await search(ana, 'buscateste');
  assert.deepEqual(r2.usuarios.map((x) => x.username), [USERNAMES[2], USERNAMES[0]]); // Bruno, Zelda (ordem alfabética)
  assert.deepEqual([r2.usuarios[0].seguindo, r2.usuarios[1].seguindo], [true, false]); // a Ana ainda segue o Bruno
  assert.deepEqual((await search(ana, `@${USERNAMES[2]}`)).usuarios.map((x) => x.username), [USERNAMES[2]]); // por @usuário
  assert.deepEqual((await search(ana, 'BRUNO buscateste')).usuarios.map((x) => x.username), [USERNAMES[2]]); // várias palavras, sem diferenciar maiúsculas
  assert.deepEqual((await search(ana, 'bruno zelda')).usuarios, []); // todas as palavras precisam casar
  assert.deepEqual((await search(ana, USERNAMES[1])).usuarios, []); // a própria Ana nunca aparece
  assert.deepEqual((await search(ana, '   ')).usuarios, []); // busca vazia
  assert.equal((await search(zelda.id, 'bruno buscateste')).usuarios[0].seguindo, false); // para a Zelda, o Bruno NÃO está seguido
  const p2 = await search(ana, 'buscateste', 2);
  assert.deepEqual([p2.usuarios.length, p2.pagina, p2.temMais], [0, 2, false]);
  console.log('   OK: o Bruno volta a aparecer (seguindo); @usuário, várias palavras, paginação.');

  console.log('5) Conferindo se acentos e maiúsculas são ignorados (depende do banco)...');
  const accent = await search(ana, 'BRÚNO');
  console.log(accent.usuarios.some((x) => x.username === USERNAMES[2]) ? '   OK: "BRÚNO" achou o Bruno.' : '   AVISO: "BRÚNO" não achou "Bruno" (o banco diferencia acentos). Avise-me.');

  console.log('\nTudo certo: a busca de perfis funciona no banco real.');
} catch (err) {
  console.error('\nFALHOU:', err);
  process.exitCode = 1;
} finally {
  await cleanup();
  console.log('Dados de teste removidos.');
  await prisma.$disconnect();
}