// TESTE MANUAL das Notificações no banco de verdade.
// Cria 1 administradora (Zelda) e 3 alunas (Ana, Bia e Carla) de TESTE (@example.com), faz seguir, postar, curtir, comentar e
// publicar aviso, confere as notificações geradas (e que nenhuma fica "órfã" no banco), a lista por aba, excluir uma e
// limpar tudo. APAGA só o que criou.
// Rode com:  node scripts/try-notificacoes-service.js
import assert from 'node:assert/strict';
import { prisma } from '../src/lib/prisma.js';
import { createAdmin } from '../src/services/administradores.service.js';
import { createAluno } from '../src/services/alunos.service.js';
import { createNotice } from '../src/services/avisos.service.js';
import { clearNotifications, deleteNotification, listNotifications } from '../src/services/notificacoes.service.js';
import { createComment, createPost, deletePost, likePost, unlikePost } from '../src/services/postagens.service.js';
import { followUser, unfollowUser } from '../src/services/usuarios.service.js';
import { deleteNotificationsByIds } from '../src/utils/notifications.js';
import { validateAlunoInput } from '../src/validators/aluno.validator.js';

const EMAILS = ['teste.nexus.notif.zelda@example.com', 'teste.nexus.notif.ana@example.com', 'teste.nexus.notif.bia@example.com', 'teste.nexus.notif.carla@example.com'];
const USERNAMES = ['teste.notif.zelda', 'teste.notif.ana', 'teste.notif.bia', 'teste.notif.carla'];
const SENHA = 'senha-de-teste-123';

const body = (nome, email, username, cpf) => ({ nome, sobrenome: 'NotifTeste', username, cpf, data_nascimento: '2000-05-17', email, senha: SENHA });
const status = async (promise) => {
  try { await promise; return 'ok'; } catch (err) { return `${err.status}/${err.code}`; }
};
const list = (viewer, aba = 'todas', extra = {}) => listNotifications(viewer, { aba, limite: 20, ...extra });
const tipos = async (viewer, aba) => (await list(viewer, aba)).notificacoes.map((n) => n.tipo);

// Apaga SOMENTE o que o teste criou (ordem por causa das chaves estrangeiras).
async function cleanup() {
  const where = { OR: [{ email: { in: EMAILS } }, { username: { in: USERNAMES } }] };
  const users = await prisma.usuario.findMany({ where, select: { idUSUARIO: true } });
  const ids = users.map((u) => u.idUSUARIO);
  if (ids.length === 0) return;
  const notes = await prisma.notificacao.findMany({
    where: { OR: [{ USUARIO_idUSUARIO_NOTIFICADO: { in: ids } }, { USUARIO_idUSUARIO_ATOR: { in: ids } }] },
    select: { idNOTIFICACAO: true },
  });
  await deleteNotificationsByIds(prisma, notes.map((n) => n.idNOTIFICACAO));
  await prisma.usuario_notificacao.deleteMany({ where: { OR: [{ USUARIO_SEGUINDO_USUARIO_id_seguidor: { in: ids } }, { USUARIO_SEGUINDO_USUARIO_id_seguido: { in: ids } }] } });
  await prisma.curtida.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.comentario.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.postagem.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } }); // o banco apaga em cascata o que for dela
  await prisma.aviso.deleteMany({ where: { ADM_USUARIO_idUSUARIO: { in: ids } } });
  await prisma.usuario_seguindo.deleteMany({ where: { OR: [{ USUARIO_id_seguidor: { in: ids } }, { USUARIO_id_seguido: { in: ids } }] } });
  await prisma.aluno.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.adm.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.usuario.deleteMany({ where: { idUSUARIO: { in: ids } } });
}

// Notificações dessas pessoas que ficaram SEM a linha de ligação (o defeito que este teste mais quer evitar).
let testIds = [];
async function orphans() {
  const notes = await prisma.notificacao.findMany({ where: { USUARIO_idUSUARIO_NOTIFICADO: { in: testIds } }, select: { idNOTIFICACAO: true } });
  const ids = notes.map((n) => n.idNOTIFICACAO);
  if (ids.length === 0) return 0;
  const where = { NOTIFICACAO_idNOTIFICACAO: { in: ids } };
  const linked = new Set([
    ...(await prisma.notificacao_curtida.findMany({ where })), ...(await prisma.notificacao_comentario.findMany({ where })),
    ...(await prisma.notificacao_postagem.findMany({ where })), ...(await prisma.notificacao_seguidor.findMany({ where })),
    ...(await prisma.notificacao_aviso.findMany({ where })),
  ].map((l) => l.NOTIFICACAO_idNOTIFICACAO));
  return ids.filter((id) => !linked.has(id)).length;
}
const total = (userId) => prisma.notificacao.count({ where: { USUARIO_idUSUARIO_NOTIFICADO: userId } });

try {
  await cleanup();

  console.log('1) Criando 1 administradora (Zelda) e 3 alunas (Ana, Bia e Carla)...');
  const zelda0 = await createAdmin(validateAlunoInput(body('Zelda', EMAILS[0], USERNAMES[0], '529.982.247-25')));
  await createAluno(validateAlunoInput(body('Ana', EMAILS[1], USERNAMES[1], '111.444.777-35')));
  await createAluno(validateAlunoInput(body('Bia', EMAILS[2], USERNAMES[2], '123.456.789-09')));
  await createAluno(validateAlunoInput(body('Carla', EMAILS[3], USERNAMES[3], '987.654.321-00')));
  const idOf = async (username) => (await prisma.usuario.findUnique({ where: { username }, select: { idUSUARIO: true } })).idUSUARIO;
  const zelda = { id: zelda0.id, tipo: 'ADM' };
  const ana = { id: await idOf(USERNAMES[1]), tipo: 'ALUNO' };
  const bia = { id: await idOf(USERNAMES[2]), tipo: 'ALUNO' };
  const carla = { id: await idOf(USERNAMES[3]), tipo: 'ALUNO' };
  testIds = [zelda.id, ana.id, bia.id, carla.id];
  console.log(`   OK: Zelda ${zelda.id}, Ana ${ana.id}, Bia ${bia.id}, Carla ${carla.id}.`);

  console.log('2) Seguir: Bia segue a Ana → a Ana recebe "novo seguidor" (uma só, mesmo seguindo duas vezes)...');
  await followUser(bia.id, ana.id);
  await followUser(bia.id, ana.id);
  assert.deepEqual(await tipos(ana), ['NOVO_SEGUIDOR']);
  let n = (await list(ana, 'seguidores')).notificacoes[0];
  assert.equal(n.ator.username, USERNAMES[2]); assert.equal(n.euSigo, false); assert.equal(n.contexto, null);
  await followUser(ana.id, bia.id);
  assert.equal((await list(ana, 'seguidores')).notificacoes[0].euSigo, true);
  assert.equal(await orphans(), 0);
  console.log('   OK.');

  console.log('3) Deixar de seguir apaga a notificação; seguir de novo gera uma nova...');
  await unfollowUser(bia.id, ana.id);
  assert.equal(await total(ana.id), 0);
  await followUser(bia.id, ana.id);
  assert.equal(await total(ana.id), 1);
  assert.equal(await orphans(), 0);
  console.log('   OK.');

  console.log('4) Nova postagem da Ana: quem a segue recebe (Bia sim; Carla suspensa não; Zelda com notificações desativadas não)...');
  // (o "seguir" abaixo é só preparação do cenário, direto no banco, para não gerar notificações de seguidor da Ana)
  await prisma.usuario_seguindo.create({ data: { USUARIO_id_seguidor: carla.id, USUARIO_id_seguido: ana.id, data: new Date() } });
  await prisma.usuario_seguindo.create({ data: { USUARIO_id_seguidor: zelda.id, USUARIO_id_seguido: ana.id, data: new Date() } });
  await prisma.usuario_notificacao.create({ data: { USUARIO_SEGUINDO_USUARIO_id_seguidor: zelda.id, USUARIO_SEGUINDO_USUARIO_id_seguido: ana.id, notificacao: 'DESATIVADO' } });
  await prisma.aluno.update({ where: { USUARIO_idUSUARIO: carla.id }, data: { status: 'SUSPENSO' } });
  const zeldaAntes = await total(zelda.id);
  const post = await createPost(ana, { titulo: 'Postagem da Ana', conteudo: 'texto' }, null);
  assert.deepEqual(await tipos(bia, 'interacoes'), ['POST_USUARIO_SEGUIDO']); // (a Bia também tem o "novo seguidor" da Ana, na outra aba)
  n = (await list(bia, 'interacoes')).notificacoes[0];
  assert.equal(n.contexto, 'Postagem da Ana'); assert.equal(n.postagemId, post.id); assert.equal(n.ator.username, USERNAMES[1]);
  assert.equal(await total(carla.id), 0); assert.equal(await total(zelda.id), zeldaAntes); assert.equal(await total(ana.id), 1); // a Ana não se notifica
  assert.equal(await orphans(), 0);
  console.log('   OK.');

  console.log('5) Curtir e comentar: a Ana (autora) recebe; curtir a própria postagem não notifica; descurtir apaga...');
  await likePost(bia, post.id);
  await likePost(bia, post.id);
  await createComment(bia, post.id, { comentario: 'Muito bom!' });
  await likePost(ana, post.id);
  await createComment(ana, post.id, { comentario: 'obrigada' });
  assert.deepEqual((await tipos(ana, 'interacoes')).sort(), ['COMENTARIO_POST', 'CURTIDA_POST']);
  const inter = (await list(ana, 'interacoes')).notificacoes;
  assert.ok(inter.every((x) => x.postagemId === post.id && x.contexto === 'Postagem da Ana'));
  await unlikePost(bia, post.id);
  assert.deepEqual(await tipos(ana, 'interacoes'), ['COMENTARIO_POST']);
  await likePost(bia, post.id);
  assert.equal((await tipos(ana, 'interacoes')).length, 2);
  assert.equal(await orphans(), 0);
  console.log('   OK.');

  console.log('6) Aviso da Zelda: Ana e Bia recebem; a Zelda (autora) e a Carla (suspensa) não...');
  const notice = await createNotice(zelda, { titulo: 'AVISO TESTE', conteudo: 'conteúdo do aviso' }, null);
  for (const u of [ana, bia]) {
    const a = (await list(u, 'avisos')).notificacoes;
    assert.equal(a.length, 1); assert.equal(a[0].avisoId, notice.id); assert.equal(a[0].contexto, 'AVISO TESTE'); assert.equal(a[0].ator.tipo_usuario, 'ADM');
  }
  assert.equal((await list(zelda, 'avisos')).notificacoes.length, 0); assert.equal(await total(carla.id), 0);
  assert.equal(await orphans(), 0);
  console.log('   OK.');

  console.log('7) A lista da Ana: ordem, abas e dados secretos...');
  const all = await list(ana);
  assert.deepEqual(all.notificacoes.map((x) => x.tipo), ['AVISO_POST', 'CURTIDA_POST', 'COMENTARIO_POST', 'NOVO_SEGUIDOR']); // mais nova primeiro
  assert.deepEqual(all.notificacoes.map((x) => x.id), [...all.notificacoes.map((x) => x.id)].sort((a, b) => b - a));
  assert.deepEqual((await tipos(ana, 'seguidores')), ['NOVO_SEGUIDOR']); assert.deepEqual((await tipos(ana, 'avisos')), ['AVISO_POST']);
  const page1 = await list(ana, 'todas', { limite: 3 });
  assert.equal(page1.notificacoes.length, 3); assert.equal(page1.temMais, true);
  const page2 = await list(ana, 'todas', { limite: 3, antesDe: page1.proximo });
  assert.equal(page2.notificacoes.length, 1); assert.equal(page2.temMais, false);
  const json = JSON.stringify(all);
  for (const secret of ['cpf', 'senha', 'data_nascimento', ...EMAILS]) assert.ok(!json.includes(secret), `vazou: ${secret}`);
  console.log('   OK.');

  console.log('8) Aluna suspensa que agiu antes some da lista; ao ser reativada volta...');
  await prisma.aluno.update({ where: { USUARIO_idUSUARIO: carla.id }, data: { status: 'ATIVO' } });
  await likePost(carla, post.id);
  const comCarla = (await list(ana)).notificacoes.length;
  await prisma.aluno.update({ where: { USUARIO_idUSUARIO: carla.id }, data: { status: 'SUSPENSO' } });
  assert.equal((await list(ana)).notificacoes.length, comCarla - 1);
  await prisma.aluno.update({ where: { USUARIO_idUSUARIO: carla.id }, data: { status: 'ATIVO' } });
  assert.equal((await list(ana)).notificacoes.length, comCarla);
  console.log('   OK.');

  console.log('9) Excluir uma: só a própria; some da lista e do banco; a curtida em si continua...');
  const alvo = (await list(ana, 'avisos')).notificacoes[0];
  assert.equal(await status(deleteNotification(bia, alvo.id)), '404/NOTIFICATION_NOT_FOUND'); // de outra pessoa
  assert.equal(await status(deleteNotification(ana, 999999999)), '404/NOTIFICATION_NOT_FOUND');
  assert.deepEqual(await deleteNotification(ana, alvo.id), { excluida: true });
  assert.equal((await list(ana, 'avisos')).notificacoes.length, 0);
  assert.equal((await list(bia, 'avisos')).notificacoes.length, 1); // a da Bia continua
  assert.equal(await status(deleteNotification(ana, alvo.id)), '404/NOTIFICATION_NOT_FOUND');
  const curtida = (await list(ana, 'interacoes')).notificacoes.find((x) => x.tipo === 'CURTIDA_POST');
  await deleteNotification(ana, curtida.id);
  assert.ok((await prisma.curtida.count({ where: { USUARIO_idUSUARIO: bia.id, POSTAGEM_idPOSTAGEM: post.id } })) === 1);
  assert.equal(await orphans(), 0);
  console.log('   OK.');

  console.log('10) Excluir a postagem apaga as notificações dela (e só as dela)...');
  await followUser(bia.id, zelda.id);
  const antes = await total(zelda.id);
  await deletePost(ana, post.id);
  assert.deepEqual(await tipos(bia), ['AVISO_POST', 'NOVO_SEGUIDOR']); // some só a da postagem (a Ana também seguiu a Bia)
  assert.equal(await total(zelda.id), antes);
  assert.equal(await orphans(), 0);
  console.log('   OK.');

  console.log('11) Limpar tudo: só as minhas; as dos outros ficam...');
  const biaAntes = await total(bia.id);
  assert.ok(biaAntes > 0 && (await total(ana.id)) > 0);
  const r = await clearNotifications(ana);
  assert.ok(r.excluidas > 0); assert.equal(await total(ana.id), 0); assert.equal(await total(bia.id), biaAntes);
  assert.deepEqual((await list(ana)).notificacoes, []);
  assert.deepEqual(await clearNotifications(ana), { excluidas: 0 });
  assert.equal(await orphans(), 0);
  console.log('   OK.');

  console.log('\nTudo certo.');
} catch (err) {
  console.error('\nFALHOU:', err);
  process.exitCode = 1;
} finally {
  console.log('Limpando os dados de teste...');
  await cleanup().catch((err) => { console.error('Falha na limpeza:', err); process.exitCode = 1; });
  await prisma.$disconnect();
}
