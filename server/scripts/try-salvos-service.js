// TESTE MANUAL da página Salvos (aba "salvos" de GET /api/postagens) no banco de verdade.
// Cria 1 administradora e 2 alunos de TESTE (@example.com) e 3 postagens, salva/dessalva, suspende e reativa
// uma postagem, exclui outra e confere o que a lista de salvos devolve em cada passo. APAGA só o que criou.
// Rode com:  node scripts/try-salvos-service.js
import assert from 'node:assert/strict';
import { prisma } from '../src/lib/prisma.js';
import { createAdmin } from '../src/services/administradores.service.js';
import { reactivatePost, suspendPost } from '../src/services/adminPostagens.service.js';
import { createAluno } from '../src/services/alunos.service.js';
import { createPost, deletePost, listPosts, savePost, unsavePost } from '../src/services/postagens.service.js';
import { validateAlunoInput } from '../src/validators/aluno.validator.js';
import { validateFeedQuery } from '../src/validators/postagem.validator.js';

const EMAILS = ['teste.nexus.salvos.adm@example.com', 'teste.nexus.salvos.ana@example.com', 'teste.nexus.salvos.bruno@example.com'];
const USERNAMES = ['teste.salvos.adm', 'teste.salvos.ana', 'teste.salvos.bruno'];
const SENHA = 'senha-de-teste-123';

const body = (nome, email, username, cpf) => ({
  nome,
  sobrenome: 'SalvosTeste',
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
  const postIds = (await prisma.postagem.findMany({ where: { USUARIO_idUSUARIO: { in: ids } }, select: { idPOSTAGEM: true } })).map((p) => p.idPOSTAGEM);
  await prisma.salva_postagem.deleteMany({ where: { OR: [{ USUARIO_idUSUARIO: { in: ids } }, { POSTAGEM_idPOSTAGEM: { in: postIds } }] } });
  await prisma.modera_postagem.deleteMany({ where: { OR: [{ ADM_USUARIO_idUSUARIO: { in: ids } }, { POSTAGEM_idPOSTAGEM: { in: postIds } }] } });
  await prisma.postagem.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.aluno.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.adm.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.usuario.deleteMany({ where: { idUSUARIO: { in: ids } } });
}

const saved = async (viewer, q = {}) => listPosts(viewer, validateFeedQuery({ aba: 'salvos', ...q }));
const conteudos = (r) => r.postagens.map((p) => p.conteudo);

try {
  await cleanup();

  console.log('1) Criando 1 administradora (Zelda), 2 alunos (Ana e Bruno) e 3 postagens do Bruno...');
  const zelda = await createAdmin(validateAlunoInput(body('Zelda', EMAILS[0], USERNAMES[0], '529.982.247-25')));
  await createAluno(validateAlunoInput(body('Ana', EMAILS[1], USERNAMES[1], '111.444.777-35')));
  await createAluno(validateAlunoInput(body('Bruno', EMAILS[2], USERNAMES[2], '123.456.789-09')));
  const find = (username) => prisma.usuario.findUnique({ where: { username }, select: { idUSUARIO: true } });
  const ana = { id: (await find(USERNAMES[1])).idUSUARIO, tipo: 'ALUNO' };
  const bruno = { id: (await find(USERNAMES[2])).idUSUARIO, tipo: 'ALUNO' };
  const adm = { id: zelda.id, tipo: 'ADM' };
  const p1 = await createPost(bruno, { titulo: null, conteudo: 'Salvos teste 1' }, null);
  const p2 = await createPost(bruno, { titulo: null, conteudo: 'Salvos teste 2' }, null);
  const p3 = await createPost(bruno, { titulo: null, conteudo: 'Salvos teste 3' }, null);
  console.log(`   OK: administradora ${adm.id}, Ana ${ana.id}, Bruno ${bruno.id}, postagens ${p1.id}, ${p2.id}, ${p3.id}.`);

  console.log('2) A Ana ainda não salvou nada: a lista de salvos vem vazia...');
  assert.deepEqual(await saved(ana), { postagens: [], temMais: false });
  console.log('   OK.');

  console.log('3) A Ana salva as postagens 1 e 3 (a 2 não)...');
  assert.deepEqual(await savePost(ana, p1.id), { salvou: true });
  assert.deepEqual(await savePost(ana, p1.id), { salvou: true }); // salvar de novo não dá erro
  await savePost(ana, p3.id);
  const r3 = await saved(ana);
  assert.deepEqual(conteudos(r3), ['Salvos teste 3', 'Salvos teste 1']); // a postagem mais nova primeiro
  assert.ok(r3.postagens.every((p) => p.salvou === true && p.ehAutor === false && p.podeExcluir === false));
  assert.equal(r3.temMais, false);
  const json = JSON.stringify(r3);
  assert.ok(!json.includes('@example.com') && !json.includes('"cpf"') && !json.includes('"senha"'), 'vazou dado sensível');
  assert.deepEqual(await saved(bruno), { postagens: [], temMais: false }); // o que a Ana salva não aparece para o Bruno
  console.log('   OK: 2 salvas, mais nova primeiro; o Bruno continua sem salvos.');

  console.log('4) Paginação: limite 1 e cursor...');
  const a = await saved(ana, { limite: '1' });
  assert.deepEqual([conteudos(a), a.temMais], [['Salvos teste 3'], true]);
  const b = await saved(ana, { limite: '1', antesDe: String(a.postagens[0].id) });
  assert.deepEqual([conteudos(b), b.temMais], [['Salvos teste 1'], false]);
  console.log('   OK.');

  console.log('5) Administradora suspende a postagem 3: some dos salvos da Ana; reativa: volta...');
  await suspendPost({ adminId: adm.id, postId: p3.id, justificativa: 'Justificativa de teste número 1 com tamanho suficiente.' });
  assert.deepEqual(conteudos(await saved(ana)), ['Salvos teste 1']);
  await reactivatePost({ adminId: adm.id, postId: p3.id, justificativa: 'Justificativa de teste número 2 com tamanho suficiente.' });
  assert.deepEqual(conteudos(await saved(ana)), ['Salvos teste 3', 'Salvos teste 1']);
  console.log('   OK: suspensa some, reativada volta (continuava salva).');

  console.log('6) A Ana remove a postagem 1 dos salvos...');
  assert.deepEqual(await unsavePost(ana, p1.id), { salvou: false });
  assert.deepEqual(await unsavePost(ana, p1.id), { salvou: false }); // repetir não dá erro
  assert.deepEqual(conteudos(await saved(ana)), ['Salvos teste 3']);
  console.log('   OK.');

  console.log('7) O Bruno exclui a postagem 3: some dos salvos da Ana (o banco apaga em cascata)...');
  await deletePost(bruno, p3.id);
  assert.deepEqual(await saved(ana), { postagens: [], temMais: false });
  console.log('   OK.');

  console.log('\nTudo certo: a lista de Salvos funciona no banco real.');
} catch (err) {
  console.error('\nFALHOU:', err);
  process.exitCode = 1;
} finally {
  await cleanup();
  console.log('Dados de teste removidos.');
  await prisma.$disconnect();
}
