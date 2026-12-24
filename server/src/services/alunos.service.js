import argon2 from 'argon2';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/AppError.js';
import { cpfFingerprint } from '../utils/cpfFingerprint.js';

// Erro padrão de duplicidade (409 = conflito).
// "fields" permite ao frontend mostrar a mensagem embaixo do campo certo.
// Se e-mail E nome de usuário já existem, os dois campos vêm marcados.
//
// CPF repetido (decisão 25): a mensagem é GENÉRICA e NÃO marca nenhum campo, para a tela
// não virar uma consulta de "este CPF já tem conta?". E-mail e usuário são conferidos primeiro:
// se algum deles também conflitar, só ele é informado (o CPF nunca é mencionado).
export function conflictError({ emailTaken, usernameTaken, cpfTaken }) {
    if (!emailTaken && !usernameTaken) {
        if (cpfTaken) {
            return new AppError(409, 'REGISTRATION_NOT_POSSIBLE', 'Não foi possível concluir o cadastro com os dados informados.');
        }
        throw new Error('conflictError chamado sem nenhum conflito.');
    }

    const fields = {};
    if (emailTaken) fields.email = 'E-mail já cadastrado.';
    if (usernameTaken) fields.username = 'Este nome de usuário já está em uso.';

    // O código segue o primeiro conflito (e-mail tem prioridade, como antes).
    if (emailTaken) {
        const message = usernameTaken
            ? 'E-mail já cadastrado e nome de usuário já em uso.'
            : 'E-mail já cadastrado.';
        return new AppError(409, 'EMAIL_ALREADY_EXISTS', message, fields);
    }
    return new AppError(409, 'USERNAME_ALREADY_EXISTS', 'Este nome de usuário já está em uso.', fields);
}

// Consulta o banco para saber o que já existe (e-mail, nome de usuário e/ou CPF).
// O CPF é procurado pelo carimbo (HMAC), nunca pelo Argon2.
export async function findConflicts(data) {
    const [byEmail, byUsername, byCpf] = await Promise.all([
        prisma.usuario.findUnique({ where: { email: data.email }, select: { idUSUARIO: true } }),
        prisma.usuario.findUnique({ where: { username: data.username }, select: { idUSUARIO: true } }),
        prisma.usuario.findUnique({ where: { cpf_hmac: cpfFingerprint(data.cpf) }, select: { idUSUARIO: true } }),
    ]);
    return { emailTaken: Boolean(byEmail), usernameTaken: Boolean(byUsername), cpfTaken: Boolean(byCpf) };
}

// Há algum conflito? (usado nos dois cadastros)
export const hasConflict = (c) => c.emailTaken || c.usernameTaken || c.cpfTaken;

/**
 * Cria um aluno (usuario + aluno) no banco.
 *
 * Recebe dados JÁ VALIDADOS por validateAlunoInput:
 *   { nome, sobrenome, username (minúsculo), cpf (só dígitos), data_nascimento (Date),
 *     email (minúsculo), senha }
 *
 * - CPF e senha são gravados como HASH Argon2 (argon2id, parâmetros padrão da biblioteca).
 *   Cada hash leva um "salt" aleatório: o mesmo CPF gera hashes diferentes.
 *   Por isso a unicidade do CPF usa outra coluna, `cpf_hmac` (carimbo HMAC, UNIQUE).
 * - E-mail, nome de usuário e CPF são ÚNICOS (UNIQUE no banco). CPF repetido = 409 genérico.
 * - tipo_usuario = 'ALUNO' e status = 'ATIVO' são definidos AQUI, nunca pelo cliente.
 * - usuario e aluno são criados juntos: se um falhar, nenhum é salvo.
 * - imagem: caminho do arquivo já salvo (opcional; será usado quando ligarmos o upload).
 *
 * Devolve só dados seguros: nunca cpf nem senha (nem os hashes).
 */
export async function createAluno(data, imagem = null) {
    // Verificação rápida ANTES do hash: o Argon2 é lento de propósito,
    // então evitamos gastar processamento com dados que já existem.
    const conflicts = await findConflicts(data);
    if (hasConflict(conflicts)) throw conflictError(conflicts);

    // Os dois hashes são calculados ao mesmo tempo.
    const [cpfHash, senhaHash] = await Promise.all([
        argon2.hash(data.cpf),
        argon2.hash(data.senha),
    ]);

    try {
        const usuario = await prisma.usuario.create({
            data: {
                nome: data.nome,
                sobrenome: data.sobrenome,
                username: data.username,
                cpf: cpfHash,
                cpf_hmac: cpfFingerprint(data.cpf),
                data_nascimento: data.data_nascimento,
                email: data.email,
                senha: senhaHash,
                imagem,
                tipo_usuario: 'ALUNO',
                // Criação aninhada: o Prisma cria o usuario e o aluno numa única transação.
                aluno: { create: { status: 'ATIVO' } },
            },
            // select = só o que pode voltar na resposta
            select: {
                idUSUARIO: true,
                nome: true,
                sobrenome: true,
                username: true,
                email: true,
                imagem: true,
                tipo_usuario: true,
            },
        });

        return {
            id: usuario.idUSUARIO,
            nome: usuario.nome,
            sobrenome: usuario.sobrenome,
            username: usuario.username,
            email: usuario.email,
            imagem: usuario.imagem,
            tipo_usuario: usuario.tipo_usuario,
        };
    } catch (err) {
        // P2002 = violação de unicidade. Cobre o caso de dois cadastros simultâneos
        // passarem pela verificação acima. Em vez de depender do formato do aviso do
        // Prisma, consultamos o banco de novo para descobrir QUAL campo conflitou.
        if (err?.code === 'P2002') {
            const conflicts = await findConflicts(data);
            if (hasConflict(conflicts)) throw conflictError(conflicts);
        }
        throw err; // qualquer outro erro vira 500 no errorHandler
    }
}
