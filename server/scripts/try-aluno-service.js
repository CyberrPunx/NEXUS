// TESTE MANUAL do alunos.service (usa o banco de verdade).
// Cria alunos de teste, confere o que foi gravado e APAGA só os alunos de teste.
// Rode com:  node scripts/try-aluno-service.js
import assert from 'node:assert/strict';
import argon2 from 'argon2';
import { prisma } from '../src/lib/prisma.js';
import { createAluno } from '../src/services/alunos.service.js';
import { validateAlunoInput } from '../src/validators/aluno.validator.js';

const EMAIL_1 = 'teste.nexus.etapa4.a@example.com';
const EMAIL_2 = 'teste.nexus.etapa4.b@example.com';
const EMAIL_3 = 'teste.nexus.etapa4.c@example.com';
const TEST_EMAILS = [EMAIL_1, EMAIL_2, EMAIL_3];
const USER_1 = 'teste.nexus.a';
const USER_2 = 'teste.nexus.b';
const CPF = '529.982.247-25'; // CPF de teste válido (não é de uma pessoa real)

const body = (email, username) => ({
    nome: 'Teste',
    sobrenome: 'Nexus',
    username,
    cpf: CPF,
    data_nascimento: '2000-05-17',
    email,
    senha: 'senha-de-teste-123',
});

// Apaga SOMENTE os usuários de teste (aluno primeiro, por causa da chave estrangeira).
async function cleanup() {
    await prisma.aluno.deleteMany({ where: { usuario: { email: { in: TEST_EMAILS } } } });
    await prisma.usuario.deleteMany({ where: { email: { in: TEST_EMAILS } } });
}

try {
    await cleanup(); // garante começar limpo

    console.log('1) Criando aluno válido...');
    const created = await createAluno(validateAlunoInput(body(EMAIL_1, USER_1)));
    console.log('   Resposta do service:', created);
    assert.equal(created.tipo_usuario, 'ALUNO');
    assert.equal(created.username, USER_1);
    assert.ok(!('senha' in created) && !('cpf' in created), 'a resposta não pode conter senha nem cpf');

    console.log('2) Conferindo o que ficou gravado no banco...');
    const row = await prisma.usuario.findUnique({
        where: { email: EMAIL_1 },
        include: { aluno: true },
    });
    assert.equal(row.tipo_usuario, 'ALUNO');
    assert.equal(row.username, USER_1);
    assert.equal(row.aluno.status, 'ATIVO');
    assert.ok(row.senha.startsWith('$argon2id$'), 'senha deve estar em hash argon2id');
    assert.ok(row.cpf.startsWith('$argon2id$'), 'cpf deve estar em hash argon2id');
    assert.notEqual(row.cpf, '52998224725', 'cpf NÃO pode estar em texto puro');
    assert.ok(await argon2.verify(row.senha, 'senha-de-teste-123'), 'hash da senha confere');
    assert.ok(await argon2.verify(row.cpf, '52998224725'), 'hash do cpf confere');
    assert.equal(row.data_nascimento.toISOString().slice(0, 10), '2000-05-17');
    console.log('   OK: hashes argon2id, username salvo, tipo ALUNO, status ATIVO, data correta.');

    console.log('3) Mesmo CPF com outro e-mail (deve ser aceito)...');
    await createAluno(validateAlunoInput(body(EMAIL_2, USER_2)));
    const rows = await prisma.usuario.findMany({
        where: { email: { in: TEST_EMAILS } },
        select: { cpf: true },
    });
    assert.equal(rows.length, 2);
    assert.notEqual(rows[0].cpf, rows[1].cpf, 'hashes do mesmo CPF devem ser diferentes (salt)');
    console.log('   OK: CPF repetido aceito, com hashes diferentes.');

    console.log('4) Mesmo e-mail de novo, com outro username (deve dar 409 no e-mail)...');
    await assert.rejects(
        () => createAluno(validateAlunoInput(body(EMAIL_1, 'teste.nexus.outro'))),
        (err) =>
            err.status === 409 &&
            err.code === 'EMAIL_ALREADY_EXISTS' &&
            Object.keys(err.fields).join() === 'email',
    );
    console.log('   OK: 409 EMAIL_ALREADY_EXISTS (só o campo email).');

    console.log('5) Mesmo username com outro e-mail (deve dar 409 no username)...');
    await assert.rejects(
        () => createAluno(validateAlunoInput(body(EMAIL_3, USER_1))),
        (err) =>
            err.status === 409 &&
            err.code === 'USERNAME_ALREADY_EXISTS' &&
            Object.keys(err.fields).join() === 'username',
    );
    console.log('   OK: 409 USERNAME_ALREADY_EXISTS (só o campo username).');

    console.log('6) Username com maiúsculas é o mesmo username (deve dar 409)...');
    await assert.rejects(
        () => createAluno(validateAlunoInput(body(EMAIL_3, 'TESTE.Nexus.A'))),
        (err) => err.status === 409 && err.code === 'USERNAME_ALREADY_EXISTS',
    );
    console.log('   OK: Maiúsculas viram minúsculas antes de comparar.');

    console.log('7) E-mail e username repetidos juntos (os dois campos marcados)...');
    await assert.rejects(
        () => createAluno(validateAlunoInput(body(EMAIL_1, USER_1))),
        (err) => err.code === 'EMAIL_ALREADY_EXISTS' && 'email' in err.fields && 'username' in err.fields,
    );
    console.log('   OK: fields traz email e username.');

    console.log('\nTODOS OS TESTES PASSARAM.');
} catch (err) {
    console.error('\nFALHOU:', err);
    process.exitCode = 1;
} finally {
    await cleanup();
    console.log('Alunos de teste removidos.');
    await prisma.$disconnect();
}