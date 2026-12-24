// TESTE MANUAL de sugestões e seguir/deixar de seguir (usa o banco de verdade).
// Cria 3 alunos de teste, percorre os casos e APAGA só o que foi criado por ele.
// Rode com:  node scripts/try-usuarios-service.js
import assert from 'node:assert/strict';
import { prisma } from '../src/lib/prisma.js';
import { createAluno } from '../src/services/alunos.service.js';
import { followUser, listSuggestions, unfollowUser } from '../src/services/usuarios.service.js';
import { validateAlunoInput } from '../src/validators/aluno.validator.js';
import { proximoCpf } from './lib/cpfsDeTeste.js';

const people = ['a', 'b', 'c'].map((letter) => ({
    email: `teste.nexus.seg.${letter}@example.com`,
    username: `teste.seg.${letter}`,
}));
const TEST_EMAILS = people.map((person) => person.email);

const body = ({ email, username }) => ({
    nome: 'Teste',
    sobrenome: 'Seguir',
    username,
    cpf: proximoCpf(), // CPF de teste válido (não é de uma pessoa real)
    data_nascimento: '2000-05-17',
    email,
    senha: 'senha-de-teste-123',
});

// Apaga SOMENTE o que o teste criou (ordem por causa das chaves estrangeiras).
async function cleanup() {
    const users = await prisma.usuario.findMany({
        where: { email: { in: TEST_EMAILS } },
        select: { idUSUARIO: true },
    });
    const ids = users.map((user) => user.idUSUARIO);
    if (ids.length > 0) {
        await prisma.usuario_seguindo.deleteMany({
            where: { OR: [{ USUARIO_id_seguidor: { in: ids } }, { USUARIO_id_seguido: { in: ids } }] },
        });
    }
    await prisma.aluno.deleteMany({ where: { usuario: { email: { in: TEST_EMAILS } } } });
    await prisma.usuario.deleteMany({ where: { email: { in: TEST_EMAILS } } });
}

const countFollows = (followerId, targetId) =>
    prisma.usuario_seguindo.count({ where: { USUARIO_id_seguidor: followerId, USUARIO_id_seguido: targetId } });

const idsOf = async (userId, options = { limit: 1000 }) =>
    (await listSuggestions(userId, options)).usuarios.map((user) => user.id);

try {
    await cleanup(); // garante começar limpo

    console.log('1) Criando 3 alunos de teste...');
    const [a, b, c] = await Promise.all(people.map((person) => createAluno(validateAlunoInput(body(person)))));
    console.log(`   OK: ids ${a.id}, ${b.id}, ${c.id}.`);

    console.log('2) Sugestões para A: traz B e C, não traz o próprio A...');
    let ids = await idsOf(a.id);
    assert.ok(ids.includes(b.id) && ids.includes(c.id), 'B e C devem aparecer');
    assert.ok(!ids.includes(a.id), 'a própria pessoa não pode aparecer');
    const { usuarios } = await listSuggestions(a.id, { limit: 1000 });
    for (const user of usuarios) {
        assert.deepEqual(Object.keys(user).sort(), ['id', 'imagem', 'nome', 'sobrenome', 'tipo_usuario', 'username']);
    }
    console.log('   OK: e só os campos públicos (sem e-mail, cpf nem senha).');

    console.log('3) Administradores também aparecem nas sugestões...');
    const admin = await prisma.adm.findFirst({ select: { USUARIO_idUSUARIO: true } });
    if (admin) {
        assert.ok(ids.includes(admin.USUARIO_idUSUARIO), 'o administrador deve aparecer');
        console.log('   OK: administrador encontrado nas sugestões.');
    } else {
        console.log('   (pulado: não há administrador no banco; rode npm run admin:create)');
    }

    console.log('4) Ordem e paginação por cursor...');
    const page1 = await listSuggestions(a.id, { limit: 1 });
    assert.equal(page1.usuarios.length, 1);
    assert.equal(page1.temMais, true);
    const page2 = await listSuggestions(a.id, { limit: 1, beforeId: page1.usuarios[0].id });
    assert.ok(page2.usuarios[0].id < page1.usuarios[0].id, 'a próxima página traz ids menores (mais antigos)');
    const all = await idsOf(a.id);
    assert.deepEqual(all, [...all].sort((x, y) => y - x), 'ordem: do mais novo ao mais antigo');
    const last = await listSuggestions(a.id, { limit: 1000 });
    assert.equal(last.temMais, false);
    console.log('   OK: cursor sem repetir, ordem decrescente, temMais correto.');

    console.log('5) A segue B...');
    assert.deepEqual(await followUser(a.id, b.id), { seguindo: true });
    assert.equal(await countFollows(a.id, b.id), 1);
    ids = await idsOf(a.id);
    assert.ok(!ids.includes(b.id) && ids.includes(c.id), 'B some das sugestões de A; C continua');
    assert.ok((await idsOf(b.id)).includes(a.id), 'para B, A continua sugerido (seguir não é mútuo)');
    console.log('   OK: 1 linha em usuario_seguindo, B sai das sugestões de A.');

    console.log('6) Seguir de novo (idempotente)...');
    assert.deepEqual(await followUser(a.id, b.id), { seguindo: true });
    assert.equal(await countFollows(a.id, b.id), 1);
    await Promise.all([followUser(a.id, c.id), followUser(a.id, c.id)]); // dois cliques ao mesmo tempo
    assert.equal(await countFollows(a.id, c.id), 1);
    console.log('   OK: continua 1 linha, mesmo com dois pedidos simultâneos.');

    console.log('7) Casos de erro...');
    await assert.rejects(
        () => followUser(a.id, a.id),
        (err) => err.status === 400 && err.code === 'CANNOT_FOLLOW_SELF',
    );
    await assert.rejects(
        () => followUser(a.id, 2147483000),
        (err) => err.status === 404 && err.code === 'USER_NOT_FOUND',
    );
    console.log('   OK: seguir a si mesmo = 400; usuário inexistente = 404.');

    console.log('8) Aluno suspenso não aparece nem pode ser seguido...');
    await unfollowUser(a.id, c.id);
    await prisma.aluno.update({ where: { USUARIO_idUSUARIO: c.id }, data: { status: 'SUSPENSO' } });
    assert.ok(!(await idsOf(a.id)).includes(c.id), 'C suspenso não aparece');
    await assert.rejects(
        () => followUser(a.id, c.id),
        (err) => err.status === 404 && err.code === 'USER_NOT_FOUND',
    );
    await prisma.aluno.update({ where: { USUARIO_idUSUARIO: c.id }, data: { status: 'ATIVO' } });
    console.log('   OK: suspenso fica de fora.');

    console.log('9) Deixar de seguir (idempotente)...');
    assert.deepEqual(await unfollowUser(a.id, b.id), { seguindo: false });
    assert.equal(await countFollows(a.id, b.id), 0);
    assert.ok((await idsOf(a.id)).includes(b.id), 'B volta às sugestões');
    assert.deepEqual(await unfollowUser(a.id, b.id), { seguindo: false });
    console.log('   OK: linha removida, B volta às sugestões, repetir não dá erro.');

    console.log('\nTODOS OS TESTES PASSARAM.');
} catch (err) {
    console.error('\nFALHOU:', err);
    process.exitCode = 1;
} finally {
    await cleanup().catch((err) => console.error('Falha na limpeza:', err.message));
    console.log('Dados de teste removidos.');
    await prisma.$disconnect();
}
