// TESTE MANUAL do Mural de Avisos no banco de verdade.
// Cria 2 administradoras (Zelda e Lia) e 1 aluna (Ana) de TESTE (@example.com), publica, lista, exclui e confere
// as permissões em cada passo. APAGA só o que criou. Rode com:  node scripts/try-avisos-service.js
import assert from 'node:assert/strict';
import { prisma } from '../src/lib/prisma.js';
import { createAdmin } from '../src/services/administradores.service.js';
import { createAluno } from '../src/services/alunos.service.js';
import { createNotice, deleteNotice, getNotice, listNotices } from '../src/services/avisos.service.js';
import { validateAlunoInput } from '../src/validators/aluno.validator.js';
import { validateNoticeInput, validateNoticesQuery } from '../src/validators/aviso.validator.js';

const EMAILS = ['teste.nexus.avisos.zelda@example.com', 'teste.nexus.avisos.lia@example.com', 'teste.nexus.avisos.ana@example.com'];
const USERNAMES = ['teste.avisos.zelda', 'teste.avisos.lia', 'teste.avisos.ana'];
const SENHA = 'senha-de-teste-123';

const body = (nome, email, username, cpf) => ({
  nome,
  sobrenome: 'AvisosTeste',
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
  const noticeIds = (await prisma.aviso.findMany({ where: { ADM_USUARIO_idUSUARIO: { in: ids } }, select: { idAVISO: true } })).map((a) => a.idAVISO);
  if (noticeIds.length > 0) {
    const links = await prisma.notificacao_aviso.findMany({ where: { AVISO_idAVISO: { in: noticeIds } }, select: { NOTIFICACAO_idNOTIFICACAO: true } });
    await prisma.aviso.deleteMany({ where: { idAVISO: { in: noticeIds } } });
    if (links.length > 0) await prisma.notificacao.deleteMany({ where: { idNOTIFICACAO: { in: links.map((l) => l.NOTIFICACAO_idNOTIFICACAO) } } });
  }
  await prisma.aluno.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.adm.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.usuario.deleteMany({ where: { idUSUARIO: { in: ids } } });
}

const status = async (promise) => {
  try { await promise; return 'ok'; } catch (err) { return `${err.status}/${err.code}`; }
};
const textos = (r) => r.avisos.map((a) => a.conteudo);
const lista = (viewer, q = {}) => listNotices(viewer, validateNoticesQuery(q));

try {
  await cleanup();

  console.log('1) Criando 2 administradoras (Zelda e Lia) e 1 aluna (Ana)...');
  const zelda0 = await createAdmin(validateAlunoInput(body('Zelda', EMAILS[0], USERNAMES[0], '529.982.247-25')));
  const lia0 = await createAdmin(validateAlunoInput(body('Lia', EMAILS[1], USERNAMES[1], '111.444.777-35')));
  await createAluno(validateAlunoInput(body('Ana', EMAILS[2], USERNAMES[2], '123.456.789-09')));
  const ana0 = await prisma.usuario.findUnique({ where: { username: USERNAMES[2] }, select: { idUSUARIO: true } });
  const zelda = { id: zelda0.id, tipo: 'ADM' };
  const lia = { id: lia0.id, tipo: 'ADM' };
  const ana = { id: ana0.idUSUARIO, tipo: 'ALUNO' };
  console.log(`   OK: Zelda ${zelda.id}, Lia ${lia.id}, Ana ${ana.id}.`);

  console.log('2) O mural começa sem os avisos de teste e só administradora publica...');
  assert.equal(await status(createNotice(ana, { titulo: null, conteudo: 'Aviso da aluna' }, null)), '403/FORBIDDEN');
  assert.equal((await prisma.aviso.count({ where: { conteudo: 'Aviso da aluna' } })), 0);
  console.log('   OK: a aluna recebeu 403 e nada foi gravado.');

  console.log('3) Zelda publica 3 avisos (um com título), Lia publica 1...');
  const a1 = await createNotice(zelda, validateNoticeInput({ titulo: 'Reunião geral', conteudo: 'Aviso teste 1' }, false), null);
  const a2 = await createNotice(zelda, validateNoticeInput({ conteudo: 'Aviso teste 2' }, false), null);
  const a3 = await createNotice(lia, validateNoticeInput({ conteudo: 'Aviso teste 3 😀' }, false), null);
  const a4 = await createNotice(zelda, validateNoticeInput({ conteudo: 'Aviso teste 4' }, false), null);
  assert.deepEqual([a1.titulo, a1.ehAutor, a1.podeExcluir, a3.ehAutor], ['Reunião geral', true, true, true]);
  console.log(`   OK: avisos ${a1.id}, ${a2.id}, ${a3.id}, ${a4.id}.`);

  console.log('4) Qualquer pessoa vê o mural: mais novo primeiro; permissões por quem olha...');
  const mine = (r) => r.avisos.filter((a) => [a1.id, a2.id, a3.id, a4.id].includes(a.id));
  const rAna = mine(await lista(ana));
  assert.deepEqual(rAna.map((a) => a.conteudo), ['Aviso teste 4', 'Aviso teste 3 😀', 'Aviso teste 2', 'Aviso teste 1']);
  assert.ok(rAna.every((a) => a.podeExcluir === false && a.ehAutor === false));
  const rZelda = mine(await lista(zelda));
  assert.deepEqual(rZelda.map((a) => a.podeExcluir), [true, false, true, true]); // só os dela
  const json = JSON.stringify(rAna);
  assert.ok(!json.includes('@example.com') && !json.includes('"cpf"') && !json.includes('"senha"'), 'vazou dado sensível');
  assert.equal((await getNotice(ana, a1.id)).titulo, 'Reunião geral');
  console.log('   OK: ordem, permissões e nenhum dado sensível.');

  console.log('5) Paginação com limite 1 e cursor...');
  const p1 = await lista(ana, { limite: '1' });
  assert.equal(p1.avisos.length, 1); assert.equal(p1.temMais, true);
  const p2 = await lista(ana, { limite: '1', antesDe: String(p1.avisos[0].id) });
  assert.ok(p2.avisos[0].id < p1.avisos[0].id);
  console.log('   OK.');

  console.log('6) Quem pode excluir: aluna e OUTRA administradora não; a autora sim...');
  assert.equal(await status(deleteNotice(ana, a1.id)), '403/NOT_NOTICE_AUTHOR');
  assert.equal(await status(deleteNotice(lia, a1.id)), '403/NOT_NOTICE_AUTHOR');
  assert.equal(await status(deleteNotice(zelda, a3.id)), '403/NOT_NOTICE_AUTHOR'); // aviso da Lia
  assert.equal((await getNotice(ana, a1.id)).id, a1.id);
  assert.deepEqual(await deleteNotice(zelda, a1.id), { excluido: true });
  assert.equal(await status(getNotice(ana, a1.id)), '404/NOTICE_NOT_FOUND');
  assert.equal(await status(deleteNotice(zelda, a1.id)), '404/NOTICE_NOT_FOUND'); // excluir de novo
  console.log('   OK: só a autora excluiu; depois o aviso deu 404.');

  console.log('7) Notificações do aviso são apagadas junto com ele (e as de outro aviso ficam)...');
  const mkNotif = (userId) => prisma.notificacao.create({ data: { tipo: 'AVISO_POST', data: new Date(), mensagem: 'Teste de aviso', USUARIO_idUSUARIO_NOTIFICADO: userId, USUARIO_idUSUARIO_ATOR: zelda.id } });
  const n1 = await mkNotif(ana.id); const n2 = await mkNotif(ana.id);
  await prisma.notificacao_aviso.create({ data: { NOTIFICACAO_idNOTIFICACAO: n1.idNOTIFICACAO, AVISO_idAVISO: a2.id } });
  await prisma.notificacao_aviso.create({ data: { NOTIFICACAO_idNOTIFICACAO: n2.idNOTIFICACAO, AVISO_idAVISO: a4.id } });
  await deleteNotice(zelda, a2.id);
  assert.equal(await prisma.notificacao.count({ where: { idNOTIFICACAO: n1.idNOTIFICACAO } }), 0);
  assert.equal(await prisma.notificacao.count({ where: { idNOTIFICACAO: n2.idNOTIFICACAO } }), 1);
  console.log('   OK.');

  console.log('\nTudo certo: o Mural de Avisos funciona no banco real.');
} catch (err) {
  console.error('\nFALHOU:', err);
  process.exitCode = 1;
} finally {
  try { await cleanup(); console.log('Dados de teste removidos.'); } catch (err) { console.error('Não consegui limpar os dados de teste:', err); process.exitCode = 1; }
  await prisma.$disconnect();
}
