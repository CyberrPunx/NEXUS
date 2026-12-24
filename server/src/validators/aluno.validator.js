import { z } from 'zod';
import { AppError } from '../utils/AppError.js';
import { isValidCpf, onlyDigits } from '../utils/cpf.js';
import { isRealDate, toDateOnly, todayISO } from '../utils/date.js';

// Limites dos campos. nome/sobrenome/email vêm das colunas do banco (dbNexus).
export const ALUNO_RULES = {
    nomeMax: 150, // usuario.nome VARCHAR(150)
    sobrenomeMax: 200, // usuario.sobrenome VARCHAR(200)
    emailMax: 250, // usuario.email VARCHAR(250)
    usernameMin: 3, // definido pelo projeto
    usernameMax: 30, // usuario.username VARCHAR(30)
    senhaMin: 8, // definido pelo projeto
    // LIMITE TÉCNICO (não é regra de negócio): evita que alguém envie uma senha
    // gigante só para sobrecarregar o servidor durante o hash.
    senhaMax: 128,
    dataMin: '1900-01-01', // mesmo valor do frontend; só pega erro de digitação
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Nome de usuário: letras minúsculas, números, ponto, underline e hífen.
// Não pode começar nem terminar com . _ -
const USERNAME_REGEX = /^[a-z0-9]([a-z0-9._-]*[a-z0-9])?$/;

// Nomes que dariam a impressão de ser a administração do sistema.
export const RESERVED_USERNAMES = [
    'admin',
    'administrador',
    'administracao',
    'adm',
    'nexus',
    'root',
    'suporte',
    'moderador',
    'moderacao',
    'sistema',
];

// Regras de cada campo. Os valores chegam aqui já "limpos" (ver normalizeInput).
const alunoSchema = z.object({
    nome: z
        .string()
        .min(1, 'Informe seu nome.')
        .max(ALUNO_RULES.nomeMax, `Use no máximo ${ALUNO_RULES.nomeMax} caracteres.`),

    sobrenome: z
        .string()
        .min(1, 'Informe seu sobrenome.')
        .max(ALUNO_RULES.sobrenomeMax, `Use no máximo ${ALUNO_RULES.sobrenomeMax} caracteres.`),

    username: z
        .string()
        .min(1, 'Escolha um nome de usuário.')
        .min(ALUNO_RULES.usernameMin, `O nome de usuário deve ter no mínimo ${ALUNO_RULES.usernameMin} caracteres.`)
        .max(ALUNO_RULES.usernameMax, `O nome de usuário deve ter no máximo ${ALUNO_RULES.usernameMax} caracteres.`)
        .regex(
            USERNAME_REGEX,
            'Use só letras minúsculas, números, ponto, underline ou hífen, sem começar nem terminar com símbolo.',
        )
        .refine((value) => !RESERVED_USERNAMES.includes(value), 'Este nome de usuário não está disponível.'),

    cpf: z
        .string()
        .min(1, 'Informe seu CPF.')
        .refine(isValidCpf, 'CPF inválido. Confira os números digitados.'),

    data_nascimento: z
        .string()
        .min(1, 'Informe sua data de nascimento.')
        .refine(isRealDate, 'Data de nascimento inválida.')
        .refine((date) => date <= todayISO(), 'A data de nascimento não pode ser no futuro.')
        .refine((date) => date >= ALUNO_RULES.dataMin, 'Data de nascimento inválida.'),

    email: z
        .string()
        .min(1, 'Informe seu e-mail.')
        .max(ALUNO_RULES.emailMax, `Use no máximo ${ALUNO_RULES.emailMax} caracteres.`)
        .regex(EMAIL_REGEX, 'Informe um e-mail válido (ex.: nome@dominio.com).'),

    senha: z
        .string()
        .min(1, 'Crie uma senha.')
        .min(ALUNO_RULES.senhaMin, `A senha deve ter no mínimo ${ALUNO_RULES.senhaMin} caracteres.`)
        .max(ALUNO_RULES.senhaMax, `A senha deve ter no máximo ${ALUNO_RULES.senhaMax} caracteres.`),
});

// Pega SÓ os campos que esperamos e os limpa.
// Qualquer outro campo enviado (ex.: tipo_usuario, status, id) é ignorado:
// o cliente nunca decide o perfil nem o status do aluno.
function normalizeInput(body) {
    const source = body ?? {};
    const text = (value) => (typeof value === 'string' ? value : ''); // não-texto vira vazio

    return {
        nome: text(source.nome).trim(),
        sobrenome: text(source.sobrenome).trim(),
        username: text(source.username).trim().toLowerCase(), // Ana e ana são o mesmo nome de usuário
        cpf: text(source.cpf).trim(),
        data_nascimento: text(source.data_nascimento).trim(),
        email: text(source.email).trim().toLowerCase(), // evita Ana@x.com e ana@x.com como contas distintas
        senha: text(source.senha), // senha NÃO é alterada (nem trim)
    };
}

/**
 * Valida os dados do cadastro de aluno.
 * - Sucesso: devolve os dados prontos para o service
 *   (cpf só com dígitos, data como Date, e-mail e username em minúsculas).
 * - Falha: lança AppError 400 VALIDATION_ERROR com { campo: 'mensagem' }.
 */
export function validateAlunoInput(body) {
    const input = normalizeInput(body);
    const result = alunoSchema.safeParse(input);

    if (!result.success) {
        const fields = {};
        for (const issue of result.error.issues) {
            const field = issue.path[0];
            // Só a primeira mensagem de cada campo
            if (field !== undefined && !(field in fields)) fields[field] = issue.message;
        }
        throw new AppError(
            400,
            'VALIDATION_ERROR',
            'Há campos com dados inválidos. Confira e tente novamente.',
            fields,
        );
    }

    return {
        nome: input.nome,
        sobrenome: input.sobrenome,
        username: input.username,
        cpf: onlyDigits(input.cpf),
        data_nascimento: toDateOnly(input.data_nascimento),
        email: input.email,
        senha: input.senha,
    };
}