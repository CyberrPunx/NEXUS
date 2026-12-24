// TESTE MANUAL de Postagens (usa o banco de verdade e grava imagem em uploads/posts).
// Cria 1 administrador e 2 alunos de TESTE (@example.com), publica, curte, salva, comenta,
// segue, exclui, suspende, e confere no banco as regras (inclusive a limpeza de notificações).
// APAGA só o que foi criado por ele (usuários de teste, postagens deles e as imagens).
// Rode com:  node scripts/try-postagens-service.js
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { POSTS_DIR } from '../src/config/uploads.js';
import { prisma } from '../src/lib/prisma.js';
import { suspendPost } from '../src/services/adminPostagens.service.js';
import { createAdmin } from '../src/services/administradores.service.js';
import { createAluno } from '../src/services/alunos.service.js';
import * as posts from '../src/services/postagens.service.js';
import { followUser } from '../src/services/usuarios.service.js';
import { AppError } from '../src/utils/AppError.js';
import { removePostImage } from '../src/utils/postImage.js';
import { validateAlunoInput } from '../src/validators/aluno.validator.js';
import { validateCommentInput, validateFeedQuery, validatePostInput } from '../src/validators/postagem.validator.js';
import { proximoCpf } from './lib/cpfsDeTeste.js';

const EMAILS = ['teste.nexus.post.adm@example.com', 'teste.nexus.post.a@example.com', 'teste.nexus.post.b@example.com'];
const USERNAMES = ['teste.post.adm', 'teste.post.a', 'teste.post.b'];
const SENHA = 'senha-de-teste-123';
const J = 'Justificativa de teste com tamanho suficiente.';
const PNG = () => ({ buffer: Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 7)]) });

const body = (nome, email, username) => ({
  nome,
  sobrenome: 'PostagemTeste',
  username,
  cpf: proximoCpf(), // CPF de teste válido (não é de pessoa real)
  data_nascimento: '2000-05-17',
  email,
  senha: SENHA,
});

const imageFile = (stored) => path.join(POSTS_DIR, stored.replace(/^posts\//, ''));

// Apaga SOMENTE o que o teste criou (ordem por causa das chaves estrangeiras).
async function cleanup() {
  const where = { OR: [{ email: { in: EMAILS } }, { username: { in: USERNAMES } }] };
  const ids = (await prisma.usuario.findMany({ where, select: { idUSUARIO: true } })).map((u) => u.idUSUARIO);
  if (ids.length === 0) return;

  const mine = await prisma.postagem.findMany({ where: { USUARIO_idUSUARIO: { in: ids } }, select: { idPOSTAGEM: true, imagem: true } });
  for (const p of mine) await removePostImage(p.imagem);

  // Notificações de teste (e as linhas que apontam para elas)
  const notifs = (await prisma.notificacao.findMany({
    where: { OR: [{ USUARIO_idUSUARIO_NOTIFICADO: { in: ids } }, { USUARIO_idUSUARIO_ATOR: { in: ids } }] },
    select: { idNOTIFICACAO: true },
  })).map((n) => n.idNOTIFICACAO);
  const byNotif = { NOTIFICACAO_idNOTIFICACAO: { in: notifs } };
  await prisma.notificacao_curtida.deleteMany({ where: byNotif });
  await prisma.notificacao_comentario.deleteMany({ where: byNotif });
  await prisma.notificacao_postagem.deleteMany({ where: byNotif });
  await prisma.notificacao_seguidor.deleteMany({ where: byNotif });

  await prisma.postagem.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } }); // cascata: curtidas, comentários, salvos, moderação
  await prisma.curtida.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.comentario.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.salva_postagem.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.modera_postagem.deleteMany({ where: { ADM_USUARIO_idUSUARIO: { in: ids } } });
  await prisma.notificacao.deleteMany({ where: { idNOTIFICACAO: { in: notifs } } });
  await prisma.usuario_seguindo.deleteMany({ where: { OR: [{ USUARIO_id_seguidor: { in: ids } }, { USUARIO_id_seguido: { in: ids } }] } });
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

const input = (o, hasImage = false) => validatePostInput(o, hasImage);
const feed = (viewer, o = {}) => posts.listPosts(viewer, validateFeedQuery(o));
const makeNotification = (tipo, notificado) =>
  prisma.notificacao.create({ data: { tipo, data: new Date(), mensagem: 'notificação de teste', USUARIO_idUSUARIO_NOTIFICADO: notificado } });

try {
  await cleanup();

  console.log('1) Criando 1 administrador e 2 alunos de teste...');
  const admin = await createAdmin(validateAlunoInput(body('Admin', EMAILS[0], USERNAMES[0])));
  await createAluno(validateAlunoInput(body('Ana', EMAILS[1], USERNAMES[1])));
  await createAluno(validateAlunoInput(body('Bia', EMAILS[2], USERNAMES[2])));
  const [ana, bia] = await Promise.all(USERNAMES.slice(1).map((u) => prisma.usuario.findUnique({ where: { username: u }, select: { idUSUARIO: true } })));
  const ADM = { id: admin.id, tipo: 'ADM' };
  const ANA = { id: ana.idUSUARIO, tipo: 'ALUNO' };
  const BIA = { id: bia.idUSUARIO, tipo: 'ALUNO' };
  console.log(`   OK: admin ${ADM.id}, Ana ${ANA.id}, Bia ${BIA.id}.`);

  console.log('2) Publicando: texto + imagem, imagem sozinha, e as recusas...');
  const p1 = await posts.createPost(ANA, input({ titulo: 'Título', conteudo: 'Primeira postagem' }, true), PNG());
  assert.match(p1.imagem, /^posts\/[0-9a-f-]{36}\.png$/);
  assert.ok(existsSync(imageFile(p1.imagem)), 'a imagem deveria estar em uploads/posts');
  const p2 = await posts.createPost(ANA, input({}, true), PNG());
  assert.equal(p2.conteudo, null);
  assert.throws(() => input({ titulo: 'Só título' }), (e) => e.status === 400 && Boolean(e.fields?.conteudo)); // a função de validação precisa devolver true/false
  await expectError(posts.createPost(ANA, { titulo: null, conteudo: 'x' }, { buffer: Buffer.from('isto não é uma imagem de verdade') }), 400, 'VALIDATION_ERROR');
  console.log('   OK: data/hora e status gravados, imagem em disco, título sozinho e arquivo falso recusados.');

  console.log('3) Curtindo, salvando, comentando, seguindo...');
  assert.equal((await posts.likePost(BIA, p1.id)).totalCurtidas, 1);
  assert.equal((await posts.likePost(BIA, p1.id)).totalCurtidas, 1); // repetir não duplica
  assert.equal((await posts.likePost(ADM, p1.id)).totalCurtidas, 2);
  await posts.savePost(BIA, p1.id);
  await posts.savePost(BIA, p1.id);
  const c = await posts.createComment(BIA, p1.id, validateCommentInput({ comentario: 'Boa, Ana!' }));
  assert.equal(c.totalComentarios, 1);
  const likes = await posts.listLikes(BIA, p1.id, { pagina: 1 });
  assert.equal(likes.total, 2);
  assert.ok(likes.usuarios.some((u) => u.eu === true));
  await followUser(BIA.id, ANA.id);
  const view = await posts.getPost(BIA, p1.id);
  assert.deepEqual([view.totalCurtidas, view.totalComentarios, view.curtiu, view.salvou, view.seguindoAutor, view.podeExcluir], [2, 1, true, true, true, false]);
  const fy = await feed(BIA, { aba: 'seguindo' });
  assert.deepEqual(fy.postagens.map((p) => p.id), [p2.id, p1.id]); // as mais novas primeiro
  assert.ok(!JSON.stringify(fy).includes('example.com'), 'e-mail não pode ir para o feed');
  console.log('   OK: contagens do banco (groupBy), curtir/salvar sem duplicar, comentário, aba Seguindo e flags do viewer.');

  console.log('4) Excluindo a postagem 1 (com notificações ligadas a ela)...');
  const nCur = await makeNotification('CURTIDA_POST', ANA.id);
  await prisma.notificacao_curtida.create({ data: { NOTIFICACAO_idNOTIFICACAO: nCur.idNOTIFICACAO, CURTIDA_USUARIO_idUSUARIO: BIA.id, CURTIDA_POSTAGEM_idPOSTAGEM: p1.id } });
  const nCom = await makeNotification('COMENTARIO_POST', ANA.id);
  await prisma.notificacao_comentario.create({ data: { NOTIFICACAO_idNOTIFICACAO: nCom.idNOTIFICACAO, COMENTARIO_idCOMENTARIO: c.comentario.id } });
  const nPost = await makeNotification('POST_USUARIO_SEGUIDO', BIA.id);
  await prisma.notificacao_postagem.create({ data: { NOTIFICACAO_idNOTIFICACAO: nPost.idNOTIFICACAO, POSTAGEM_idPOSTAGEM: p1.id } });
  const nOther = await makeNotification('POST_USUARIO_SEGUIDO', BIA.id);
  await prisma.notificacao_postagem.create({ data: { NOTIFICACAO_idNOTIFICACAO: nOther.idNOTIFICACAO, POSTAGEM_idPOSTAGEM: p2.id } });

  await expectError(posts.deletePost(BIA, p1.id), 403, 'NOT_POST_AUTHOR');
  await expectError(posts.deletePost(ADM, p1.id), 403, 'NOT_POST_AUTHOR'); // administrador suspende, não exclui
  assert.deepEqual(await posts.deletePost(ANA, p1.id), { excluida: true });
  assert.equal(await prisma.postagem.count({ where: { idPOSTAGEM: p1.id } }), 0);
  assert.equal(await prisma.curtida.count({ where: { POSTAGEM_idPOSTAGEM: p1.id } }), 0);
  assert.equal(await prisma.comentario.count({ where: { POSTAGEM_idPOSTAGEM: p1.id } }), 0);
  assert.equal(await prisma.salva_postagem.count({ where: { POSTAGEM_idPOSTAGEM: p1.id } }), 0);
  const left = await prisma.notificacao.findMany({ where: { idNOTIFICACAO: { in: [nCur, nCom, nPost, nOther].map((n) => n.idNOTIFICACAO) } } });
  assert.deepEqual(left.map((n) => n.idNOTIFICACAO), [nOther.idNOTIFICACAO], 'só a notificação da OUTRA postagem pode sobrar');
  assert.equal(existsSync(imageFile(p1.imagem)), false, 'a imagem deveria ter sido apagada do disco');
  await expectError(posts.getPost(BIA, p1.id), 404, 'POST_NOT_FOUND');
  console.log('   OK: só o autor exclui; curtidas, comentários, salvos e as 3 espécies de notificação sumiram; imagem removida; a outra notificação ficou.');

  console.log('4b) Comentários: flags do viewer e exclusão (só o autor)...');
  const cBia = await posts.createComment(BIA, p2.id, { comentario: 'Comentário da Bia' });
  const cAna = await posts.createComment(ANA, p2.id, { comentario: 'Comentário da Ana' });
  assert.deepEqual([cBia.comentario.ehAutor, cBia.comentario.podeExcluir, cBia.comentario.seguindoAutor], [true, true, false]);
  const seenByBia = (await posts.listComments(BIA, p2.id, { limite: 20 })).comentarios;
  const byName = Object.fromEntries(seenByBia.map((x) => [x.autor.username, x]));
  assert.deepEqual([byName[USERNAMES[2]].podeExcluir, byName[USERNAMES[1]].podeExcluir, byName[USERNAMES[1]].seguindoAutor], [true, false, true]); // Bia segue a Ana desde o passo 3
  assert.ok(!JSON.stringify(seenByBia).includes('example.com'), 'e-mail não pode ir para os comentários');
  const nC = await makeNotification('COMENTARIO_POST', ANA.id);
  await prisma.notificacao_comentario.create({ data: { NOTIFICACAO_idNOTIFICACAO: nC.idNOTIFICACAO, COMENTARIO_idCOMENTARIO: cBia.comentario.id } });
  await expectError(posts.deleteComment(ANA, p2.id, cBia.comentario.id), 403, 'NOT_COMMENT_AUTHOR');
  await expectError(posts.deleteComment(ADM, p2.id, cBia.comentario.id), 403, 'NOT_COMMENT_AUTHOR');
  await expectError(posts.deleteComment(BIA, p2.id, 999999999), 404, 'COMMENT_NOT_FOUND');
  await expectError(posts.deleteComment(BIA, 999999999, cBia.comentario.id), 404, 'POST_NOT_FOUND');
  assert.deepEqual(await posts.deleteComment(BIA, p2.id, cBia.comentario.id), { excluido: true, totalComentarios: 1 });
  assert.equal(await prisma.comentario.count({ where: { idCOMENTARIO: cBia.comentario.id } }), 0);
  assert.equal(await prisma.notificacao.count({ where: { idNOTIFICACAO: nC.idNOTIFICACAO } }), 0, 'a notificação do comentário apagado deveria sumir');
  await expectError(posts.deleteComment(BIA, p2.id, cBia.comentario.id), 404, 'COMMENT_NOT_FOUND'); // 2ª vez
  assert.equal(await prisma.comentario.count({ where: { idCOMENTARIO: cAna.comentario.id } }), 1, 'o comentário da Ana continua');
  console.log('   OK: flags de permissão/seguir, 403 para quem não é o autor (inclusive administrador), 404, notificação apagada junto.');

  console.log('5) Suspendendo a postagem 2...');
  await expectError(suspendPost({ adminId: ADM.id, postId: 999999999, justificativa: J }), 404, 'POST_NOT_FOUND');
  const s = await suspendPost({ adminId: ADM.id, postId: p2.id, justificativa: J });
  assert.deepEqual(s, { id: p2.id, status: 'SUSPENSA' });
  await expectError(suspendPost({ adminId: ADM.id, postId: p2.id, justificativa: J }), 409, 'POST_ALREADY_SUSPENDED');
  const rows = await prisma.modera_postagem.findMany({ where: { POSTAGEM_idPOSTAGEM: p2.id } });
  assert.equal(rows.length, 1);
  assert.deepEqual([rows[0].ADM_USUARIO_idUSUARIO, rows[0].justificativa], [ADM.id, J]);
  assert.deepEqual((await feed(BIA)).postagens.filter((p) => p.id === p2.id), []);
  assert.deepEqual((await feed(BIA, { autor: USERNAMES[1] })).postagens, []);
  await expectError(posts.getPost(BIA, p2.id), 404, 'POST_NOT_FOUND');
  await expectError(posts.getPost(ANA, p2.id), 404, 'POST_NOT_FOUND'); // nem o autor vê
  await expectError(posts.likePost(BIA, p2.id), 404, 'POST_NOT_FOUND');
  await expectError(posts.createComment(BIA, p2.id, { comentario: 'oi' }), 404, 'POST_NOT_FOUND');
  await expectError(posts.deletePost(ANA, p2.id), 404, 'POST_NOT_FOUND');
  const seen = await posts.getPost(ADM, p2.id);
  assert.equal(seen.status, 'SUSPENSA');
  assert.equal(seen.suspensao.justificativa, J);
  assert.equal(await prisma.postagem.count({ where: { idPOSTAGEM: p2.id } }), 1, 'a postagem suspensa continua no banco');
  console.log('   OK: status + 1 linha de moderação, some do feed e do perfil, 404 para os alunos, administrador ainda vê com a justificativa.');

  console.log('\nTudo certo: postagens funcionando no banco real.');
} catch (err) {
  console.error('\nFALHOU:', err);
  process.exitCode = 1;
} finally {
  await cleanup();
  console.log('Dados de teste removidos.');
  await prisma.$disconnect();
}
