// TESTE MANUAL do Perfil no banco de verdade.
// Cria 1 administradora (Zelda) e 2 alunas (Ana e Bia) de TESTE (@example.com), segue/deixa de seguir, edita dados,
// contato e links, troca e remove a foto e confere o que cada pessoa enxerga. APAGA só o que criou.
// Rode com:  node scripts/try-perfil-service.js
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { AVATARS_DIR } from '../src/config/uploads.js';
import { prisma } from '../src/lib/prisma.js';
import { createAdmin } from '../src/services/administradores.service.js';
import { createAluno } from '../src/services/alunos.service.js';
import { changePhoto, getProfile, listFollows, removePhoto, updateProfile } from '../src/services/perfil.service.js';
import { validateAlunoInput } from '../src/validators/aluno.validator.js';
import { validateProfileUpdate } from '../src/validators/perfil.validator.js';

const EMAILS = ['teste.nexus.perfil.zelda@example.com', 'teste.nexus.perfil.ana@example.com', 'teste.nexus.perfil.bia@example.com'];
const USERNAMES = ['teste.perfil.zelda', 'teste.perfil.ana', 'teste.perfil.bia'];
const SENHA = 'senha-de-teste-123';
// PNG mínimo válido (só precisa ter a assinatura de PNG para passar na conferência de tipo).
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);

const body = (nome, email, username, cpf) => ({ nome, sobrenome: 'PerfilTeste', username, cpf, data_nascimento: '2000-05-17', email, senha: SENHA });
const status = async (promise) => {
  try { await promise; return 'ok'; } catch (err) { return `${err.status}/${err.code}`; }
};
const fileOf = (imagem) => path.join(AVATARS_DIR, imagem.split('/')[1]);

// Apaga SOMENTE o que o teste criou (ordem por causa das chaves estrangeiras).
async function cleanup() {
  const where = { OR: [{ email: { in: EMAILS } }, { username: { in: USERNAMES } }] };
  const users = await prisma.usuario.findMany({ where, select: { idUSUARIO: true, imagem: true } });
  const ids = users.map((u) => u.idUSUARIO);
  if (ids.length === 0) return;
  const contatos = await prisma.contato.findMany({ where: { USUARIO_idUSUARIO: { in: ids } }, select: { idCONTATO: true } });
  await prisma.link.deleteMany({ where: { CONTATO_idCONTATO: { in: contatos.map((c) => c.idCONTATO) } } });
  await prisma.contato.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.usuario_seguindo.deleteMany({ where: { OR: [{ USUARIO_id_seguidor: { in: ids } }, { USUARIO_id_seguido: { in: ids } }] } });
  await prisma.aluno.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.adm.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.usuario.deleteMany({ where: { idUSUARIO: { in: ids } } });
}

let lastPhotos = [];
try {
  await cleanup();

  console.log('1) Criando 1 administradora (Zelda) e 2 alunas (Ana e Bia)...');
  const zelda0 = await createAdmin(validateAlunoInput(body('Zelda', EMAILS[0], USERNAMES[0], '529.982.247-25')));
  await createAluno(validateAlunoInput(body('Ana', EMAILS[1], USERNAMES[1], '111.444.777-35')));
  await createAluno(validateAlunoInput(body('Bia', EMAILS[2], USERNAMES[2], '123.456.789-09')));
  const idOf = async (username) => (await prisma.usuario.findUnique({ where: { username }, select: { idUSUARIO: true } })).idUSUARIO;
  const zelda = { id: zelda0.id, tipo: 'ADM' };
  const ana = { id: await idOf(USERNAMES[1]), tipo: 'ALUNO' };
  const bia = { id: await idOf(USERNAMES[2]), tipo: 'ALUNO' };
  console.log(`   OK: Zelda ${zelda.id}, Ana ${ana.id}, Bia ${bia.id}.`);

  console.log('2) Perfil recém-criado: tudo vazio, sem dados secretos...');
  const p0 = await getProfile(ana, USERNAMES[1]);
  assert.deepEqual([p0.ehEu, p0.podeSeguir, p0.euSigo, p0.sobreMim, p0.formacao], [true, false, false, null, null]);
  assert.deepEqual(p0.contato, { email: null, telefone: null, links: [] });
  assert.deepEqual(p0.totais, { seguidores: 0, seguindo: 0, postagens: 0 });
  const json = JSON.stringify(p0);
  for (const secret of ['cpf', 'senha', 'data_nascimento', EMAILS[1]]) assert.ok(!json.includes(secret), `vazou: ${secret}`);
  const pAnaPorBia = await getProfile(bia, USERNAMES[1]);
  assert.deepEqual([pAnaPorBia.ehEu, pAnaPorBia.podeSeguir, pAnaPorBia.euSigo], [false, true, false]);
  console.log('   OK.');

  console.log('3) Seguir: Bia e Zelda seguem a Ana; a Ana segue a Zelda...');
  const now = new Date();
  await prisma.usuario_seguindo.create({ data: { USUARIO_id_seguidor: bia.id, USUARIO_id_seguido: ana.id, data: now } });
  await prisma.usuario_seguindo.create({ data: { USUARIO_id_seguidor: zelda.id, USUARIO_id_seguido: ana.id, data: now } });
  await prisma.usuario_seguindo.create({ data: { USUARIO_id_seguidor: ana.id, USUARIO_id_seguido: zelda.id, data: now } });
  let pAna = await getProfile(bia, USERNAMES[1]);
  assert.deepEqual(pAna.totais, { seguidores: 2, seguindo: 1, postagens: 0 });
  assert.equal(pAna.euSigo, true);
  const seguidores = await listFollows(bia, USERNAMES[1], 'seguidores', { pagina: 1 });
  assert.deepEqual(seguidores.usuarios.map((u) => u.username).sort(), [USERNAMES[0], USERNAMES[2]].sort());
  assert.equal(seguidores.usuarios.find((u) => u.id === bia.id).ehEu, true);
  assert.equal(seguidores.usuarios.find((u) => u.id === zelda.id).euSigo, false);
  assert.ok(!JSON.stringify(seguidores).includes(EMAILS[0]));
  const seguindo = await listFollows(zelda, USERNAMES[1], 'seguindo', { pagina: 1 });
  assert.deepEqual(seguindo.usuarios.map((u) => u.username), [USERNAMES[0]]);
  console.log('   OK: totais e listas batem.');

  console.log('4) Ana edita nome, sobre mim, formação, e-mail, telefone e 2 links...');
  const edit = validateProfileUpdate({
    nome: '  Ana   Clara ',
    sobreMim: 'Estudante de administração.\nGosto de dados. 😀',
    formacao: 'Administração — turma 2024',
    contato: { email: 'ANA.Contato@Example.com', telefone: '(11) 91234-5678', links: [{ titulo: 'LinkedIn', url: 'linkedin.com/in/ana' }, { titulo: 'GitHub', url: 'https://github.com/ana' }] },
  });
  pAna = await updateProfile(ana, edit);
  assert.equal(pAna.nome, 'Ana Clara');
  assert.equal(pAna.sobreMim, 'Estudante de administração.\nGosto de dados. 😀');
  assert.equal(pAna.contato.email, 'ana.contato@example.com');
  assert.deepEqual(pAna.contato.links.map((l) => [l.titulo, l.url]), [['LinkedIn', 'https://linkedin.com/in/ana'], ['GitHub', 'https://github.com/ana']]);
  const raw = await prisma.usuario.findUnique({ where: { username: USERNAMES[1] }, select: { email: true, username: true } });
  assert.equal(raw.email, EMAILS[1]); // o e-mail da CONTA não muda
  console.log('   OK: gravado (com emoji), links normalizados com https://, e-mail da conta intacto.');

  console.log('5) Outra pessoa vê o contato; editar de novo troca os links; links [] apaga...');
  const visto = await getProfile(bia, USERNAMES[1]);
  assert.equal(visto.contato.links.length, 2);
  await updateProfile(ana, validateProfileUpdate({ contato: { links: [{ titulo: 'Site', url: 'https://ana.dev' }] } }));
  assert.deepEqual((await getProfile(bia, USERNAMES[1])).contato.links.map((l) => l.titulo), ['Site']);
  assert.equal((await getProfile(bia, USERNAMES[1])).contato.email, 'ana.contato@example.com'); // e-mail não foi tocado
  await updateProfile(ana, validateProfileUpdate({ contato: { links: [], telefone: '' } }));
  const semLinks = await getProfile(bia, USERNAMES[1]);
  assert.deepEqual([semLinks.contato.links.length, semLinks.contato.telefone], [0, null]);
  assert.equal(await prisma.contato.count({ where: { USUARIO_idUSUARIO: ana.id } }), 1); // uma só linha de contato
  console.log('   OK.');

  console.log('6) Foto: trocar, trocar de novo (a antiga é apagada) e remover...');
  const f1 = await changePhoto(ana, { buffer: PNG });
  lastPhotos.push(f1.imagem);
  assert.match(f1.imagem, /^avatars\/[0-9a-f-]{36}\.png$/);
  assert.ok(existsSync(fileOf(f1.imagem)));
  const f2 = await changePhoto(ana, { buffer: PNG });
  lastPhotos.push(f2.imagem);
  assert.ok(!existsSync(fileOf(f1.imagem)), 'a foto antiga deveria ter sido apagada');
  assert.ok(existsSync(fileOf(f2.imagem)));
  assert.equal((await getProfile(bia, USERNAMES[1])).imagem, f2.imagem);
  assert.equal(await status(changePhoto(ana, { buffer: Buffer.from('isto não é uma imagem ........') })), '400/VALIDATION_ERROR');
  assert.ok(existsSync(fileOf(f2.imagem)), 'foto inválida não pode apagar a atual');
  await removePhoto(ana);
  assert.equal((await getProfile(bia, USERNAMES[1])).imagem, null);
  assert.ok(!existsSync(fileOf(f2.imagem)));
  lastPhotos = [];
  console.log('   OK.');

  console.log('7) Aluna suspensa some: 404 para alunas, administradora ainda vê, listas e totais não a contam...');
  await prisma.aluno.update({ where: { USUARIO_idUSUARIO: bia.id }, data: { status: 'SUSPENSO' } });
  assert.equal(await status(getProfile(ana, USERNAMES[2])), '404/USER_NOT_FOUND');
  const pBia = await getProfile(zelda, USERNAMES[2]);
  assert.deepEqual([pBia.podeSeguir, pBia.id], [false, bia.id]);
  pAna = await getProfile(zelda, USERNAMES[1]);
  assert.deepEqual(pAna.totais, { seguidores: 1, seguindo: 1, postagens: 0 }); // Bia suspensa não conta
  assert.deepEqual((await listFollows(zelda, USERNAMES[1], 'seguidores', { pagina: 1 })).usuarios.map((u) => u.username), [USERNAMES[0]]);
  assert.equal(await status(getProfile(ana, 'teste.perfil.naoexiste')), '404/USER_NOT_FOUND');
  console.log('   OK.');

  console.log('\nTudo certo. Apagando os dados de teste...');
} finally {
  for (const imagem of lastPhotos) await import('node:fs/promises').then((fs) => fs.unlink(fileOf(imagem)).catch(() => {}));
  await cleanup();
  await prisma.$disconnect();
}
console.log('Pronto. (Nada de teste ficou no banco.)');
