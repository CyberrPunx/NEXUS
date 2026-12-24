import { validateField } from './validators.js';

// O formulário de administrador usa as MESMAS regras do cadastro de aluno (utils/validators.js).
// Só trocamos o texto das mensagens que falam na primeira pessoa ("seu nome"), porque aqui quem
// digita é um administrador cadastrando OUTRA pessoa. Mensagem desconhecida passa como veio.
const WORDING = {
  'Informe seu nome.': 'Informe o nome.',
  'Informe seu sobrenome.': 'Informe o sobrenome.',
  'Informe seu CPF.': 'Informe o CPF.',
  'Informe sua data de nascimento.': 'Informe a data de nascimento.',
  'Informe seu e-mail.': 'Informe o e-mail.',
  'Confirme sua senha.': 'Confirme a senha.',
};

export function validateAdminField(name, values) {
  const message = validateField(name, values);
  return WORDING[message] ?? message;
}

// Mesma ordem dos campos na tela (usada para focar o primeiro campo inválido).
const FIELD_NAMES = ['nome', 'sobrenome', 'username', 'cpf', 'data_nascimento', 'email', 'senha', 'confirmarSenha'];

export function validateAdminForm(values) {
  return Object.fromEntries(FIELD_NAMES.map((name) => [name, validateAdminField(name, values)]));
}
