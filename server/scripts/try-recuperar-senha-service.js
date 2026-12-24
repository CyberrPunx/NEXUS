// TESTE MANUAL da Recuperação de senha no banco de verdade (pelas rotas HTTP reais).
// Cria 1 aluna de TESTE (@example.com), confere: verificar e-mail+CPF (erro igual para e-mail inexistente e CPF
// errado), código de uso único, troca da senha (o hash novo é gravado), nenhuma sessão criada e o limite de
// tentativas por e-mail. APAGA só o que criou.
// Rode com:  node scripts/try-recuperar-senha-service.js
import assert from 'node:assert/strict';
import argon2 from 'argon2';
import app from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { createAluno } from '../src/services/alunos.service.js';
import { validateAlunoInput } from '../src/validators/aluno.validator.js';

const EMAIL = 'teste.nexus.recuperar@example.com';
const USERNAME = 'teste.recuperar';
const SEM_CONTA = 'teste.nexus.recuperar.semconta@example.com';
const LIMITE = 'teste.nexus.recuperar.limite@example.com';
const CPF = '52998224725'; // CPF válido de teste
const CPF_OUTRO = '11144477735';
const SENHA_ANTIGA = 'senha-de-teste-123';
const SENHA_NOVA = 'senha-NOVA-de-teste-456';

const server = await new Promise((resolve) => {
  const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); // só aceita conexões da própria máquina
});
const BASE = `http://127.0.0.1:${server.address().port}`;

async function post(path, body) {
  const res = await fetch(`${BASE}/api/recuperar-senha${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => null);
  return { status: res.status, data, headers: res.headers };
}

async function cleanup() {
  const users = await prisma.usuario.findMany({ where: { OR: [{ email: EMAIL }, { username: USERNAME }] }, select: { idUSUARIO: true } });
  const ids = users.map((u) => u.idUSUARIO);
  if (ids.length === 0) return;
  await prisma.aluno.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.usuario.deleteMany({ where: { idUSUARIO: { in: ids } } });
}

let step = 0;
const ok = (msg) => console.log(`OK    ${++step}. ${msg}`);

try {
  await cleanup();
  await createAluno(validateAlunoInput({ nome: 'Recuperar', sobrenome: 'Teste', username: USERNAME, cpf: CPF, data_nascimento: '2000-05-17', email: EMAIL, senha: SENHA_ANTIGA }));
  const idAna = (await prisma.usuario.findUnique({ where: { email: EMAIL }, select: { idUSUARIO: true } })).idUSUARIO;

  // 1. erros de formato
  let r = await post('/verificar', { email: 'sem-arroba', cpf: '123' });
  assert.equal(r.status, 400); assert.equal(r.data.error.code, 'VALIDATION_ERROR'); assert.ok(r.data.error.fields.email && r.data.error.fields.cpf);
  ok('formato inválido de e-mail/CPF: 400 com mensagem por campo');

  // 2. CPF errado e e-mail sem conta: resposta IGUAL
  const wrong = await post('/verificar', { email: EMAIL, cpf: CPF_OUTRO });
  const missing = await post('/verificar', { email: SEM_CONTA, cpf: CPF });
  assert.equal(wrong.status, 400); assert.equal(wrong.data.error.code, 'RECOVERY_VERIFICATION_FAILED');
  assert.deepEqual(wrong.data, missing.data); assert.equal(wrong.status, missing.status);
  ok('CPF errado e e-mail sem conta dão a MESMA resposta (não revela se a conta existe)');

  // 3. certo
  r = await post('/verificar', { email: EMAIL.toUpperCase(), cpf: '529.982.247-25' });
  assert.equal(r.status, 200); assert.deepEqual(Object.keys(r.data).sort(), ['expiraEmSegundos', 'token']);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.equal(r.headers.get('set-cookie'), null);
  const token = r.data.token;
  ok('e-mail + CPF certos (com máscara e maiúsculas): devolve o código; sem cache e sem cookie de sessão');

  // 4. redefinir
  r = await post('/redefinir', { token, senha: '1234567' });
  assert.equal(r.status, 400); assert.equal(r.data.error.code, 'VALIDATION_ERROR'); assert.ok(r.data.error.fields.senha);
  ok('senha curta: 400 (e o código continua valendo)');
  r = await post('/redefinir', { token: 'lixo', senha: SENHA_NOVA });
  assert.equal(r.status, 400); assert.equal(r.data.error.code, 'RESET_TOKEN_INVALID');
  ok('código inválido: 400 RESET_TOKEN_INVALID');
  r = await post('/redefinir', { token, senha: SENHA_NOVA });
  assert.equal(r.status, 200); assert.deepEqual(r.data, { redefinida: true });
  assert.equal(r.headers.get('set-cookie'), null);
  ok('redefinir com o código: 200, sem criar sessão');

  // 5. o banco
  const row = await prisma.usuario.findUnique({ where: { idUSUARIO: idAna }, select: { senha: true, cpf: true, email: true } });
  assert.ok(row.senha.startsWith('$argon2')); assert.ok(await argon2.verify(row.senha, SENHA_NOVA)); assert.ok(!(await argon2.verify(row.senha, SENHA_ANTIGA)));
  assert.ok(await argon2.verify(row.cpf, CPF)); assert.equal(row.email, EMAIL);
  ok('banco: a senha nova está gravada como hash Argon2 (a antiga não vale mais); CPF e e-mail intactos');

  // 6. uso único
  r = await post('/redefinir', { token, senha: 'outra-senha-789' });
  assert.equal(r.status, 400); assert.equal(r.data.error.code, 'RESET_TOKEN_INVALID');
  assert.ok(await argon2.verify((await prisma.usuario.findUnique({ where: { idUSUARIO: idAna }, select: { senha: true } })).senha, SENHA_NOVA));
  ok('o mesmo código não funciona uma segunda vez');

  // 7. limite por e-mail: 5 erros e o 6º é barrado (e outro e-mail continua livre)
  const codes = [];
  for (let i = 0; i < 6; i += 1) codes.push((await post('/verificar', { email: LIMITE, cpf: CPF })).status);
  assert.deepEqual(codes, [400, 400, 400, 400, 400, 429], `status recebidos: ${codes}`);
  // (o limite por IP é 10 erros; até aqui foram 9, por isso não repetimos tentativas erradas)
  r = await post('/verificar', { email: EMAIL, cpf: CPF });
  assert.equal(r.status, 200);
  ok('limite por e-mail: 5 erros, depois 429 TOO_MANY_ATTEMPTS; outro e-mail não é afetado');

  console.log('\nTudo certo.');
} finally {
  await cleanup().catch((err) => console.error('Falha ao limpar:', err.message));
  server.close();
  await prisma.$disconnect();
}
