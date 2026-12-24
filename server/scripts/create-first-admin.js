// Cria o PRIMEIRO administrador do sistema (o administrador PRINCIPAL).
// Rode com:  npm run admin:create
//
// Por que um script? Senha e CPF precisam ser gravados como HASH Argon2,
// o que não dá para fazer inserindo SQL à mão. Os dados são digitados no terminal
// (a senha não aparece na tela) e nada fica salvo em arquivo.
import argon2 from 'argon2';
import { prisma } from '../src/lib/prisma.js';
import { AppError } from '../src/utils/AppError.js';
import { validateAlunoInput } from '../src/validators/aluno.validator.js';
import { cpfFingerprint } from '../src/utils/cpfFingerprint.js';
import { prompt } from './lib/prompt.js';

// Os campos de um administrador são os mesmos de qualquer usuário
// (colunas de "usuario"), então reaproveitamos as MESMAS regras de validação do cadastro.
const FIELDS = [
  { key: 'nome', label: 'Nome' },
  { key: 'sobrenome', label: 'Sobrenome' },
  { key: 'username', label: 'Nome de usuário (3 a 30 caracteres: letras minúsculas, números, . _ -)' },
  { key: 'cpf', label: 'CPF' },
  { key: 'data_nascimento', label: 'Data de nascimento (AAAA-MM-DD)' },
  { key: 'email', label: 'E-mail' },
  { key: 'senha', label: 'Senha (mínimo de 8 caracteres; não aparece na tela)', hidden: true },
];

// Pergunta os campos, valida, e repete só o que estiver errado.
async function collectData() {
  const values = {};
  let pending = FIELDS.map((field) => field.key);

  for (;;) {
    for (const key of pending) {
      const { label, hidden } = FIELDS.find((field) => field.key === key);
      values[key] = await prompt(`${label}: `, { hidden });
    }

    try {
      const data = validateAlunoInput(values);

      const confirmation = await prompt('Confirmar senha: ', { hidden: true });
      if (confirmation !== data.senha) {
        console.log('  - As senhas não coincidem. Digite a senha novamente.');
        pending = ['senha'];
        continue;
      }

      const [emailInUse, usernameInUse, cpfInUse] = await Promise.all([
        prisma.usuario.findUnique({ where: { email: data.email }, select: { idUSUARIO: true } }),
        prisma.usuario.findUnique({ where: { username: data.username }, select: { idUSUARIO: true } }),
        prisma.usuario.findUnique({ where: { cpf_hmac: cpfFingerprint(data.cpf) }, select: { idUSUARIO: true } }),
      ]);
      const taken = [];
      if (emailInUse) {
        console.log('  - Este e-mail já está cadastrado. Informe outro.');
        taken.push('email');
      }
      if (usernameInUse) {
        console.log('  - Este nome de usuário já está em uso. Informe outro.');
        taken.push('username');
      }
      if (cpfInUse) {
        console.log('  - Não foi possível concluir o cadastro com este CPF. Confira o número informado.');
        taken.push('cpf');
      }
      if (taken.length > 0) {
        pending = taken;
        continue;
      }

      return data;
    } catch (err) {
      if (!(err instanceof AppError) || !err.fields) throw err;
      console.log('\nCorrija os dados:');
      Object.values(err.fields).forEach((message) => console.log(`  - ${message}`));
      pending = Object.keys(err.fields);
    }
  }
}

try {
  // Segurança: este script serve só para o PRIMEIRO administrador.
  // Os demais serão criados por um administrador, dentro do sistema.
  const adminCount = await prisma.adm.count();
  if (adminCount > 0) {
    console.error('Já existe pelo menos um administrador. Este script só cria o primeiro.');
    console.error('Outros administradores serão criados por um administrador, dentro do sistema.');
    process.exitCode = 1;
  } else {
    console.log('=== Criar o primeiro administrador do Nexus ===\n');
    const data = await collectData();

    // Hash do CPF e da senha (os mesmos parâmetros usados no cadastro de alunos).
    const [cpfHash, senhaHash] = await Promise.all([argon2.hash(data.cpf), argon2.hash(data.senha)]);

    // usuario + adm criados juntos: se um falhar, nenhum é salvo.
    const admin = await prisma.usuario.create({
      data: {
        nome: data.nome,
        sobrenome: data.sobrenome,
        username: data.username,
        cpf: cpfHash,
        cpf_hmac: cpfFingerprint(data.cpf),
        data_nascimento: data.data_nascimento,
        email: data.email,
        senha: senhaHash,
        tipo_usuario: 'ADM',
        // o primeiro administrador é o PRINCIPAL (o banco só aceita um)
        adm: { create: { nivel: 'PRINCIPAL' } },
      },
      select: { idUSUARIO: true, username: true, email: true },
    });

    console.log(`\nAdministrador criado com sucesso (id ${admin.idUSUARIO}, usuário @${admin.username}, e-mail ${admin.email}). Nível: principal.`);
  }
} catch (err) {
  console.error('\nNão foi possível criar o administrador:', err.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}