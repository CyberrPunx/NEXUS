// TESTE MANUAL do fluxo de login com o banco de verdade.
// Cria um aluno de teste e regras de teste, percorre o fluxo completo e APAGA tudo no final.
// Rode com:  node scripts/try-auth-flow.js
//
// ATENÇÃO: use só em banco de DESENVOLVIMENTO. Durante o teste, uma regra "[TESTE]"
// vira a regra atual da comunidade. Por segurança, o script se recusa a rodar se já
// existir uma regra real cadastrada.
import assert from 'node:assert/strict';
import cookieParser from 'cookie-parser';
import express from 'express';
import app from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { requireAuth } from '../src/middlewares/auth.js';
import { errorHandler } from '../src/middlewares/errorHandler.js';
import { createAluno } from '../src/services/alunos.service.js';
import { validateAlunoInput } from '../src/validators/aluno.validator.js';

const EMAIL = 'teste.nexus.fluxo@example.com';
const USERNAME = 'teste.nexus.fluxo';
const SENHA = 'senha-de-teste-123';
const RULE_PREFIX = '[TESTE]';

// Servidor de teste: a API real + UMA rota protegida (requireAuth), só para provar o bloqueio.
const root = express();
root.use(cookieParser());
root.get('/__teste/protegida', requireAuth, (req, res) => res.json({ ok: true }));
root.use(app);
root.use(errorHandler);
// listen() é assíncrono: esperamos o servidor estar de fato "ouvindo" para saber a porta sorteada.
const server = await new Promise((resolve) => {
  const instance = root.listen(0, '127.0.0.1', () => resolve(instance)); // só aceita conexões da própria máquina
});
const BASE = `http://127.0.0.1:${server.address().port}`;

// Chamada HTTP simples. "token" é o valor do cookie de sessão (se houver).
async function call(method, path, { body, token } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (token) headers.Cookie = `nexus_session=${token}`;

  const res = await fetch(`${BASE}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  const setCookie = res.headers.getSetCookie().find((c) => c.startsWith('nexus_session=')) ?? null;
  return {
    status: res.status,
    json: text ? JSON.parse(text) : null,
    text,
    setCookie,
    token: setCookie ? setCookie.split(';')[0].slice('nexus_session='.length) : null,
  };
}

const login = (email = EMAIL, senha = SENHA) => call('POST', '/api/auth/login', { body: { email, senha } });
const ok = (message) => console.log(`   OK: ${message}`);

async function cleanup() {
  const user = await prisma.usuario.findUnique({ where: { email: EMAIL }, select: { idUSUARIO: true } });
  if (user) await prisma.aceita_regra.deleteMany({ where: { ALUNO_USUARIO_idUSUARIO: user.idUSUARIO } });
  await prisma.regra_comunidade.deleteMany({ where: { texto_regra: { startsWith: RULE_PREFIX } } });
  await prisma.aluno.deleteMany({ where: { usuario: { email: EMAIL } } });
  await prisma.usuario.deleteMany({ where: { email: EMAIL } });
}

try {
  // ---------- Pré-requisitos e segurança ----------
  const admin = await prisma.adm.findFirst({ select: { USUARIO_idUSUARIO: true } });
  if (!admin) throw new Error('Nenhum administrador encontrado. Rode antes:  npm run admin:create');

  await cleanup(); // sobras de execuções anteriores
  const realRules = await prisma.regra_comunidade.count();
  if (realRules > 0) {
    throw new Error('Já existe uma regra da comunidade REAL no banco; o teste não será executado para não afetar os alunos.');
  }

  const newRule = (suffix) =>
    prisma.regra_comunidade.create({
      data: { texto_regra: `${RULE_PREFIX} Regra ${suffix}`, data: new Date(), ADM_USUARIO_idUSUARIO: admin.USUARIO_idUSUARIO },
    });

  const student = await createAluno(
    validateAlunoInput({ nome: 'Teste', sobrenome: 'Fluxo', username: USERNAME, cpf: '529.982.247-25', data_nascimento: '2000-05-17', email: EMAIL, senha: SENHA }),
  );

  // ---------- 1. Sem regra cadastrada ----------
  console.log('1) Aluno ativo, SEM regra cadastrada');
  let r = await login();
  assert.equal(r.status, 503);
  assert.equal(r.json.error.code, 'COMMUNITY_RULE_UNAVAILABLE');
  assert.equal(r.setCookie, null, 'não pode criar sessão');
  ok('503 COMMUNITY_RULE_UNAVAILABLE e nenhum cookie');

  // ---------- 2. Regra existe, aluno ainda não aceitou ----------
  console.log('2) Regra cadastrada, aluno ainda não aceitou');
  const ruleA = await newRule('A');
  r = await login();
  assert.equal(r.status, 200);
  assert.equal(r.json.regraPendente.id, ruleA.idREGRA_COMUNIDADE);
  assert.equal(r.json.regraPendente.texto, ruleA.texto_regra);
  assert.equal(r.json.user.tipo_usuario, 'ALUNO');
  for (const secret of ['senha', 'cpf', 'token', r.token]) assert.ok(!r.text.includes(secret), `a resposta não pode conter "${secret}"`);
  assert.ok(r.setCookie.includes('HttpOnly') && r.setCookie.includes('SameSite=Lax') && r.setCookie.includes('Max-Age=28800'));
  ok('200 com regraPendente; cookie httpOnly, SameSite=Lax, 8 horas; sem senha/cpf/token no corpo');
  let token = r.token;

  r = await call('GET', '/api/auth/me', { token });
  assert.equal(r.status, 200);
  assert.equal(r.json.regraPendente.id, ruleA.idREGRA_COMUNIDADE);
  ok('/me continua mostrando a regra pendente');

  // ---------- 3. O PONTO CENTRAL: sem aceite gravado, nada protegido é liberado ----------
  console.log('3) Rota protegida SEM aceite (o checkbox no frontend não conta)');
  r = await call('GET', '/__teste/protegida', { token });
  assert.equal(r.status, 403);
  assert.equal(r.json.error.code, 'RULE_ACCEPTANCE_REQUIRED');
  ok('403 RULE_ACCEPTANCE_REQUIRED');

  r = await call('POST', '/api/regra-comunidade/aceite', { token, body: { regraId: 999999 } });
  assert.equal(r.status, 409);
  assert.equal(r.json.error.code, 'RULE_OUTDATED');
  r = await call('POST', '/api/regra-comunidade/aceite', { token, body: {} });
  assert.equal(r.status, 400);
  r = await call('GET', '/__teste/protegida', { token });
  assert.equal(r.status, 403);
  ok('aceite com regra errada (409) ou sem corpo (400) não libera nada');

  // ---------- 4. Aceite ----------
  console.log('4) Aceite da regra');
  r = await call('POST', '/api/regra-comunidade/aceite', { token, body: { regraId: ruleA.idREGRA_COMUNIDADE } });
  assert.equal(r.status, 200);
  assert.equal(r.json.regraPendente, null);
  assert.equal(await prisma.aceita_regra.count({ where: { ALUNO_USUARIO_idUSUARIO: student.id } }), 1);
  r = await call('GET', '/__teste/protegida', { token });
  assert.equal(r.status, 200);
  ok('aceite gravado em aceita_regra e rota protegida liberada (200)');

  r = await call('POST', '/api/regra-comunidade/aceite', { token, body: { regraId: ruleA.idREGRA_COMUNIDADE } });
  assert.equal(r.status, 200);
  assert.equal(await prisma.aceita_regra.count({ where: { ALUNO_USUARIO_idUSUARIO: student.id } }), 1);
  ok('aceitar de novo é idempotente (continua 1 registro)');

  r = await login();
  assert.equal(r.status, 200);
  assert.equal(r.json.regraPendente, null);
  ok('novo login entra direto, sem pedir a regra de novo');
  token = r.token;

  // ---------- 5. Regra nova publicada ----------
  console.log('5) Administrador publica uma regra NOVA (com o aluno logado)');
  const ruleB = await newRule('B');
  r = await call('GET', '/__teste/protegida', { token });
  assert.equal(r.status, 403);
  assert.equal(r.json.error.code, 'RULE_ACCEPTANCE_REQUIRED');
  r = await call('GET', '/api/auth/me', { token });
  assert.equal(r.json.regraPendente.id, ruleB.idREGRA_COMUNIDADE);
  ok('a sessão antiga perde o acesso na hora e /me mostra a regra nova');

  r = await call('POST', '/api/regra-comunidade/aceite', { token, body: { regraId: ruleA.idREGRA_COMUNIDADE } });
  assert.equal(r.status, 409);
  r = await call('POST', '/api/regra-comunidade/aceite', { token, body: { regraId: ruleB.idREGRA_COMUNIDADE } });
  assert.equal(r.status, 200);
  r = await call('GET', '/__teste/protegida', { token });
  assert.equal(r.status, 200);
  ok('aceitar a regra antiga dá 409; aceitar a nova libera de novo');

  // ---------- 6. Suspensão com a sessão aberta ----------
  console.log('6) Aluno suspenso COM a sessão aberta');
  await prisma.aluno.update({ where: { USUARIO_idUSUARIO: student.id }, data: { status: 'SUSPENSO' } });
  r = await call('GET', '/__teste/protegida', { token });
  assert.equal(r.status, 403);
  assert.equal(r.json.error.code, 'ACCOUNT_SUSPENDED');
  assert.ok(r.setCookie && r.setCookie.startsWith('nexus_session=;'), 'o cookie deve ser apagado');
  r = await login();
  assert.equal(r.status, 403);
  assert.equal(r.json.error.code, 'ACCOUNT_SUSPENDED');
  assert.equal(r.setCookie, null);
  r = await login(EMAIL, 'senha-errada-123');
  assert.equal(r.status, 401, 'com senha errada, o status NÃO pode vazar');
  ok('bloqueio imediato, cookie apagado, login 403 só com senha certa (senha errada continua 401)');
  await prisma.aluno.update({ where: { USUARIO_idUSUARIO: student.id }, data: { status: 'ATIVO' } });

  // ---------- 7. Cookies inválidos e logout ----------
  console.log('7) Cookie adulterado e logout');
  r = await call('GET', '/__teste/protegida', { token: 'cookie.invalido.qualquer' });
  assert.equal(r.status, 401);
  assert.ok(r.setCookie && r.setCookie.startsWith('nexus_session=;'));
  ok('cookie inválido: 401 e o cookie é apagado');

  r = await call('POST', '/api/auth/logout');
  assert.equal(r.status, 204);
  assert.ok(r.setCookie && r.setCookie.startsWith('nexus_session=;'));
  ok('logout: 204 e cookie apagado');

  console.log('\nTODOS OS TESTES DO FLUXO PASSARAM.');
} catch (err) {
  console.error('\nFALHOU:', err);
  process.exitCode = 1;
} finally {
  await cleanup().catch((err) => console.error('Falha na limpeza:', err.message));
  console.log('Dados de teste removidos.');
  server.close();
  await prisma.$disconnect();
}