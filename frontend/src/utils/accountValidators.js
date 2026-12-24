import { validateField } from './validators.js';

// Validação (só UX) da tela "Conta e segurança". O backend valida tudo de novo.
// Reaproveita as regras do cadastro e ajusta as mensagens para o contexto de troca.

export function validateAccountField(name, values) {
  switch (name) {
    case 'username':
      return validateField('username', values);

    case 'email': {
      const message = validateField('email', values);
      return message === 'Informe seu e-mail.' ? 'Informe o novo e-mail.' : message;
    }

    case 'senhaAtual':
      return values.senhaAtual ? '' : 'Informe a senha atual.';

    case 'novaSenha': {
      const message = validateField('senha', { senha: values.novaSenha });
      return message === 'Crie uma senha.' ? 'Crie a nova senha.' : message;
    }

    case 'confirmarSenha':
      if (!values.confirmarSenha) return 'Confirme a nova senha.';
      return values.confirmarSenha === values.novaSenha ? '' : 'As senhas não coincidem.';

    default:
      return '';
  }
}

// Valida os campos informados, na ordem dada. Devolve { campo: mensagem } (vazio = válido).
export function validateAccountFields(names, values) {
  return Object.fromEntries(names.map((name) => [name, validateAccountField(name, values)]));
}
