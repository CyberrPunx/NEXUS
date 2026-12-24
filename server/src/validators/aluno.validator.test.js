import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { AppError } from '../utils/AppError.js';
import { validateAlunoInput } from './aluno.validator.js';

// Corpo válido de referência; cada teste altera só o que quer testar.
const valid = () => ({
    nome: 'Ana',
    sobrenome: 'Souza',
    cpf: '529.982.247-25',
    data_nascimento: '2000-05-17',
    email: 'ana@exemplo.com',
    senha: 'senha1234',
});

// Executa e devolve os erros por campo (ou null se passou)
function errorsOf(body) {
    try {
        validateAlunoInput(body);
        return null;
    } catch (err) {
        assert.ok(err instanceof AppError);
        assert.equal(err.status, 400);
        assert.equal(err.code, 'VALIDATION_ERROR');
        return err.fields;
    }
}

describe('validateAlunoInput: dados válidos', () => {
    it('aceita um cadastro válido e normaliza os dados', () => {
        const data = validateAlunoInput({
            ...valid(),
            nome: '  Ana  ',
            email: '  Ana@Exemplo.COM ',
        });
        assert.equal(data.nome, 'Ana');
        assert.equal(data.email, 'ana@exemplo.com');
        assert.equal(data.cpf, '52998224725'); // só dígitos
        assert.equal(data.data_nascimento.toISOString(), '2000-05-17T00:00:00.000Z');
    });

    it('aceita CPF sem máscara', () => {
        assert.equal(errorsOf({ ...valid(), cpf: '52998224725' }), null);
    });

    it('ignora campos que o cliente não deveria enviar', () => {
        const data = validateAlunoInput({ ...valid(), tipo_usuario: 'ADM', status: 'SUSPENSO', idUSUARIO: 1 });
        assert.deepEqual(Object.keys(data).sort(), [
            'cpf', 'data_nascimento', 'email', 'nome', 'senha', 'sobrenome',
        ]);
    });

    it('não altera a senha (espaços fazem parte dela)', () => {
        assert.equal(validateAlunoInput({ ...valid(), senha: '  senha1234  ' }).senha, '  senha1234  ');
    });
});

describe('validateAlunoInput: dados inválidos', () => {
    it('reporta todos os campos obrigatórios ausentes', () => {
        const fields = errorsOf({});
        assert.deepEqual(Object.keys(fields).sort(), [
            'cpf', 'data_nascimento', 'email', 'nome', 'senha', 'sobrenome',
        ]);
    });

    it('trata corpo ausente e valores que não são texto', () => {
        assert.ok(errorsOf(undefined));
        assert.ok(errorsOf({ ...valid(), nome: 123, email: ['a@b.com'] }));
    });

    it('rejeita nome só com espaços', () => assert.ok(errorsOf({ ...valid(), nome: '   ' }).nome));
    it('rejeita nome acima de 150 caracteres', () =>
        assert.ok(errorsOf({ ...valid(), nome: 'a'.repeat(151) }).nome));
    it('rejeita CPF inválido', () => assert.ok(errorsOf({ ...valid(), cpf: '111.111.111-11' }).cpf));
    it('rejeita e-mail sem formato válido', () =>
        assert.ok(errorsOf({ ...valid(), email: 'ana@exemplo' }).email));
    it('rejeita senha com menos de 8 caracteres', () =>
        assert.ok(errorsOf({ ...valid(), senha: '1234567' }).senha));
    it('rejeita senha acima do limite técnico', () =>
        assert.ok(errorsOf({ ...valid(), senha: 'a'.repeat(129) }).senha));
    it('rejeita data no futuro', () =>
        assert.ok(errorsOf({ ...valid(), data_nascimento: '2999-01-01' }).data_nascimento));
    it('rejeita data inexistente (31/02)', () =>
        assert.ok(errorsOf({ ...valid(), data_nascimento: '2024-02-31' }).data_nascimento));
    it('rejeita data em formato errado', () =>
        assert.ok(errorsOf({ ...valid(), data_nascimento: '17/05/2000' }).data_nascimento));
    it('rejeita data antes de 1900', () =>
        assert.ok(errorsOf({ ...valid(), data_nascimento: '1899-12-31' }).data_nascimento));

    it('devolve só os campos com problema', () => {
        const fields = errorsOf({ ...valid(), cpf: '123', senha: '1' });
        assert.deepEqual(Object.keys(fields).sort(), ['cpf', 'senha']);
    });
});