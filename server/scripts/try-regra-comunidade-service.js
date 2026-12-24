// TESTE MANUAL da etapa 1 de Configurações: publicar versões da regra, histórico, aceites
// e a verificação "só administrador". Usa o banco de verdade.
//
// O que ele faz: cria 1 administrador e 2 alunos de TESTE (e-mails @example.com), percorre os casos
// e, no fim, APAGA tudo o que criou (inclusive as versões de regra de teste). Ao terminar, confere
// que a regra vigente voltou a ser a mesma de antes.
//
// ATENÇÃO: enquanto ele roda (poucos segundos) a regra vigente é uma regra de TESTE.
// Rode com a API parada e sem ninguém logado no sistema.
//
// Rode com:  node scripts/try-regra-comunidade-service.js
import assert from 'node:assert/strict';
import { prisma } from '../src/lib/prisma.js';
import { requireAdmin } from '../src/middlewares/requireAdmin.js';
import {
  acceptCurrentRule,
  getCurrentRule,
  getCurrentRuleForUser,
  getRuleAdminOverview,
  hasAcceptedRule,
  publishRule,
} from '../src/services/regraComunidade.service.js';
import { AppError } from '../src/utils/AppError.js';
import { validatePublishInput } from '../src/validators/regraComunidade.validator.js';
import { createHash } from 'node:crypto';

const EMAILS = {
  admin: 'teste.nexus.regra.adm@example.com',
  alunoA: 'teste.nexus.regra.a@example.com',
  alunoB: 'teste.nexus.regra.b@example.com',
};
const TEST_EMAILS = Object.values(EMAILS);

const TEXTO_1 = 'TESTE v1: respeite todas as pessoas da comunidade e não publique conteúdo ofensivo.';
const TEXTO_2 = `${TEXTO_1}\nTESTE v2: não compartilhe dados pessoais de terceiros.`;

// Apaga SOMENTE o que o teste criou (ordem por causa das chaves estrangeiras).
async function cleanup() {
  const users = await prisma.usuario.findMany({
    where: { email: { in: TEST_EMAILS } },
    select: { idUSUARIO: true },
  });
  const ids = users.map((user) => user.idUSUARIO);
  if (ids.length === 0) return;

  const rules = await prisma.regra_comunidade.findMany({
    where: { ADM_USUARIO_idUSUARIO: { in: ids } },
    select: { idREGRA_COMUNIDADE: true },
  });
  const ruleIds = rules.map((rule) => rule.idREGRA_COMUNIDADE);

  await prisma.aceita_regra.deleteMany({
    where: {
      OR: [
        { ALUNO_USUARIO_idUSUARIO: { in: ids } },
        { REGRA_COMUNIDADE_idREGRA_COMUNIDADE: { in: ruleIds } },
      ],
    },
  });
  await prisma.regra_comunidade.deleteMany({ where: { ADM_USUARIO_idUSUARIO: { in: ids } } });
  await prisma.aluno.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.adm.deleteMany({ where: { USUARIO_idUSUARIO: { in: ids } } });
  await prisma.usuario.deleteMany({ where: { idUSUARIO: { in: ids } } });
}

// Cria um usuário de teste (senha e CPF são só texto: ninguém consegue logar com eles).
const createUser = ({ email, username, tipo, status }) =>
  prisma.usuario.create({
    data: {
      nome: 'Teste',
      sobrenome: 'Regra',
      username,
      cpf: 'teste-nao-e-um-hash',
      cpf_hmac: createHash('sha256').update(`teste-regra-${username}`).digest('hex'), // coluna obrigatória e única
      data_nascimento: new Date('2000-01-01'),
      email,
      senha: 'teste-nao-e-um-hash',
      tipo_usuario: tipo,
      ...(tipo === 'ADM' ? { adm: { create: {} } } : { aluno: { create: { status } } }),
    },
    select: { idUSUARIO: true },
  });

// Confere que uma chamada falha com o AppError esperado.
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

// Executa o requireAdmin "na mão" e devolve { called, error }.
function runRequireAdmin(req) {
  let called = false;
  try {
    requireAdmin(req, {}, () => {
      called = true;
    });
  } catch (error) {
    return { called, error };
  }
  return { called, error: null };
}

let regraAntes = null;

try {
  await cleanup(); // garante começar limpo (caso uma execução anterior tenha sido interrompida)
  regraAntes = await getCurrentRule();
  const baseAntes = regraAntes?.idREGRA_COMUNIDADE ?? null;

  console.log('1) Criando 1 administrador e 2 alunos de teste (A ativo, B suspenso)...');
  const admin = await createUser({ email: EMAILS.admin, username: 'teste.regra.adm', tipo: 'ADM' });
  const alunoA = await createUser({ email: EMAILS.alunoA, username: 'teste.regra.a', tipo: 'ALUNO', status: 'ATIVO' });
  const alunoB = await createUser({ email: EMAILS.alunoB, username: 'teste.regra.b', tipo: 'ALUNO', status: 'SUSPENSO' });
  console.log(`   OK: administrador ${admin.idUSUARIO}, alunos ${alunoA.idUSUARIO} e ${alunoB.idUSUARIO}.`);

  console.log('2) Publicando a versão 1 (baseId = regra vigente de antes)...');
  const v1 = await publishRule({ adminId: admin.idUSUARIO, texto: TEXTO_1, baseId: baseAntes });
  assert.equal(v1.vigente, true);
  assert.equal(v1.publicadaPor.id, admin.idUSUARIO);
  assert.equal((await getCurrentRule()).idREGRA_COMUNIDADE, v1.id);
  console.log(`   OK: versão ${v1.id} é a vigente e traz o autor.`);

  console.log('3) Publicar com versão desatualizada ou com texto igual deve falhar...');
  await expectError(publishRule({ adminId: admin.idUSUARIO, texto: TEXTO_2, baseId: baseAntes }), 409, 'RULE_OUTDATED');
  await expectError(publishRule({ adminId: admin.idUSUARIO, texto: TEXTO_1, baseId: v1.id }), 409, 'RULE_UNCHANGED');
  assert.equal((await getCurrentRule()).idREGRA_COMUNIDADE, v1.id, 'nada novo pode ter sido gravado');
  console.log('   OK: 409 RULE_OUTDATED e 409 RULE_UNCHANGED, sem gravar nada.');

  console.log('4) Aceites: A (ativo) e B (suspenso) aceitam; só o ativo conta no painel...');
  await acceptCurrentRule(alunoA.idUSUARIO, v1.id);
  await acceptCurrentRule(alunoB.idUSUARIO, v1.id);
  let overview = await getRuleAdminOverview();
  assert.equal(overview.aceites.aceitaram, 1, 'só o aluno ativo conta');
  assert.ok(overview.aceites.total >= 1);
  console.log(`   OK: ${overview.aceites.aceitaram} aceite contado (de ${overview.aceites.total} alunos ativos).`);

  console.log('5) Leitura: aluno vê a data do aceite; administrador não tem aceite...');
  const lidaAluno = await getCurrentRuleForUser({ id: alunoA.idUSUARIO, tipo_usuario: 'ALUNO' });
  assert.ok(lidaAluno.aceiteEm instanceof Date);
  assert.equal(lidaAluno.regra.id, v1.id);
  const lidaAdmin = await getCurrentRuleForUser({ id: admin.idUSUARIO, tipo_usuario: 'ADM' });
  assert.equal(lidaAdmin.aceiteEm, null);
  console.log('   OK.');

  console.log('6) Publicando a versão 2: a 1 fica no histórico, intacta, e os aceites zeram...');
  const v2 = await publishRule({ adminId: admin.idUSUARIO, texto: TEXTO_2, baseId: v1.id });
  overview = await getRuleAdminOverview();
  assert.equal(overview.versoes[0].id, v2.id);
  assert.equal(overview.versoes[0].vigente, true);
  assert.equal(overview.versoes[1].id, v1.id);
  assert.equal(overview.versoes[1].vigente, false);
  assert.equal(overview.versoes[1].texto, TEXTO_1, 'a versão antiga não pode mudar');
  assert.equal(overview.aceites.aceitaram, 0);
  assert.equal(await hasAcceptedRule(alunoA.idUSUARIO, v2.id), false, 'aluno precisa aceitar de novo');
  assert.equal(await hasAcceptedRule(alunoA.idUSUARIO, v1.id), true, 'o aceite da versão 1 continua registrado');
  console.log('   OK: versão 2 vigente, versão 1 preservada, 0 aceites da nova.');

  console.log('7) Validação do corpo (texto e baseId)...');
  assert.deepEqual(validatePublishInput({ texto: `  ${TEXTO_1}  `, baseId: null }), { texto: TEXTO_1, baseId: null });
  for (const body of [{ texto: '', baseId: null }, { texto: 'curto', baseId: null }, { texto: 'a'.repeat(4001), baseId: null }, { texto: TEXTO_1 }, { texto: TEXTO_1, baseId: '3' }]) {
    assert.throws(() => validatePublishInput(body), (err) => err instanceof AppError && err.status === 400);
  }
  console.log('   OK: texto vazio, curto, longo e baseId ausente/inválido são recusados (400).');

  console.log('8) Verificação "só administrador" (requireAdmin)...');
  const asAdmin = runRequireAdmin({ auth: { user: { tipo_usuario: 'ADM' } } });
  assert.equal(asAdmin.called, true);
  for (const req of [{ auth: { user: { tipo_usuario: 'ALUNO' } } }, {}, { auth: null }, { auth: { user: null } }]) {
    const result = runRequireAdmin(req);
    assert.equal(result.called, false);
    assert.equal(result.error.status, 403);
    assert.equal(result.error.code, 'FORBIDDEN');
  }
  console.log('   OK: administrador passa; aluno e requisição sem sessão recebem 403.');

  console.log('\nTudo certo!');
} catch (err) {
  console.error('\nFALHOU:', err.message);
  process.exitCode = 1;
} finally {
  console.log('\nLimpando os dados de teste...');
  try {
    await cleanup();
    const regraDepois = await getCurrentRule();
    assert.equal(
      regraDepois?.idREGRA_COMUNIDADE ?? null,
      regraAntes?.idREGRA_COMUNIDADE ?? null,
      'a regra vigente não voltou a ser a de antes do teste',
    );
    console.log('Limpeza concluída. A regra vigente voltou a ser a de antes do teste.');
  } catch (cleanupError) {
    console.error('ATENÇÃO: a limpeza falhou:', cleanupError.message);
    process.exitCode = 1;
  }
  await prisma.$disconnect();
}
