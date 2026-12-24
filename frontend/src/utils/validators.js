import {
  FIELD_LIMITS,
  IMAGE_RULES,
  MIN_BIRTH_DATE,
  PASSWORD_RULES,
  USERNAME_RULES,
} from '../config/validation.js';
import { onlyDigits, todayISO } from './formatters.js';

// Cada validador devolve a mensagem de erro, ou '' se estiver válido.
// ATENÇÃO: isto é só UX. O backend valida novamente.

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Algoritmo oficial dos dígitos verificadores do CPF.
export function isValidCpf(value) {
  const d = onlyDigits(value);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;

  const checkDigit = (length) => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) sum += Number(d[i]) * (length + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };

  return checkDigit(9) === Number(d[9]) && checkDigit(10) === Number(d[10]);
}

function validateText(value, { required, max }) {
  const text = value.trim();
  if (!text) return `Informe ${required}.`;
  if (text.length > max) return `Use no máximo ${max} caracteres.`;
  return '';
}

const validators = {
  nome: (v) => validateText(v.nome, { required: 'seu nome', max: FIELD_LIMITS.nome }),

  sobrenome: (v) =>
    validateText(v.sobrenome, { required: 'seu sobrenome', max: FIELD_LIMITS.sobrenome }),

  username: (v) => {
    // O campo já força minúsculas e remove espaços; aqui só conferimos as regras.
    const username = v.username.trim().toLowerCase();
    if (!username) return 'Escolha um nome de usuário.';
    if (username.length < USERNAME_RULES.minLength) {
      return `O nome de usuário deve ter no mínimo ${USERNAME_RULES.minLength} caracteres.`;
    }
    if (username.length > USERNAME_RULES.maxLength) {
      return `O nome de usuário deve ter no máximo ${USERNAME_RULES.maxLength} caracteres.`;
    }
    if (!USERNAME_RULES.pattern.test(username)) {
      return 'Use só letras minúsculas, números, ponto, underline ou hífen, sem começar nem terminar com símbolo.';
    }
    if (USERNAME_RULES.reserved.includes(username)) return 'Este nome de usuário não está disponível.';
    return '';
  },

  cpf: (v) => {
    if (!v.cpf.trim()) return 'Informe seu CPF.';
    return isValidCpf(v.cpf) ? '' : 'CPF inválido. Confira os números digitados.';
  },

  data_nascimento: (v) => {
    const date = v.data_nascimento;
    if (!date) return 'Informe sua data de nascimento.';
    if (Number.isNaN(Date.parse(date))) return 'Data de nascimento inválida.';
    if (date > todayISO()) return 'A data de nascimento não pode ser no futuro.';
    if (date < MIN_BIRTH_DATE) return 'Data de nascimento inválida.';
    return '';
  },

  email: (v) => {
    const email = v.email.trim();
    if (!email) return 'Informe seu e-mail.';
    if (email.length > FIELD_LIMITS.email) return `Use no máximo ${FIELD_LIMITS.email} caracteres.`;
    return EMAIL_REGEX.test(email) ? '' : 'Informe um e-mail válido (ex.: nome@dominio.com).';
  },

  senha: (v) => {
    if (!v.senha) return 'Crie uma senha.';
    if (v.senha.length < PASSWORD_RULES.minLength) {
      return `A senha deve ter no mínimo ${PASSWORD_RULES.minLength} caracteres.`;
    }
    if (v.senha.length > PASSWORD_RULES.maxLength) {
      return `A senha deve ter no máximo ${PASSWORD_RULES.maxLength} caracteres.`;
    }
    return '';
  },

  confirmarSenha: (v) => {
    if (!v.confirmarSenha) return 'Confirme sua senha.';
    return v.confirmarSenha === v.senha ? '' : 'As senhas não coincidem.';
  },
};

export const validateField = (name, values) => validators[name]?.(values) ?? '';

// A ordem das chaves segue a ordem dos campos na tela
// (usada para focar o primeiro campo inválido).
export function validateForm(values) {
  return Object.fromEntries(
    Object.keys(validators).map((name) => [name, validators[name](values)])
  );
}

export function validateImage(file) {
  if (!IMAGE_RULES.acceptedTypes.includes(file.type)) {
    return 'Formato não permitido. Use JPG, PNG ou WebP.';
  }
  if (file.size > IMAGE_RULES.maxSizeBytes) {
    const mb = IMAGE_RULES.maxSizeBytes / (1024 * 1024);
    return `A imagem é muito grande. O tamanho máximo é ${mb} MB.`;
  }
  return '';
}