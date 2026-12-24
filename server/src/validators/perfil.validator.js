import { AppError } from '../utils/AppError.js';

// Limites: nome e sobrenome seguem as colunas do banco (VARCHAR 150 e 200), e-mail e telefone
// também (250 e 20), título do link (100) e endereço do link (2048). Já "sobre mim", "formação",
// a quantidade de links e o tamanho do telefone em dígitos são escolhas do projeto.
export const PROFILE = {
  nomeMax: 150,
  sobrenomeMax: 200,
  sobreMimMax: 2000,
  formacaoMax: 1000,
  emailMax: 250,
  telefoneMax: 20,
  telefoneDigitosMin: 8,
  telefoneDigitosMax: 15,
  linksMax: 5,
  linkTituloMax: 100,
  linkUrlMax: 2048,
};
export const PROFILE_LISTS = { porPagina: 20 };

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+()\-.\s]+$/;

const text = (value) => (typeof value === 'string' ? value : ''); // não-texto vira vazio
const normalize = (value) => text(value).replace(/\r\n?/g, '\n').trim();
// O banco conta caracteres (um emoji = 1); length do JavaScript conta 2. Usamos a contagem do banco.
const chars = (value) => [...value].length;
const has = (obj, key) => obj !== null && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, key);

function validation(fields) {
  return new AppError(400, 'VALIDATION_ERROR', 'Há campos com dados inválidos. Confira e tente novamente.', fields);
}

/** Nome de usuário da URL (/:username). Minúsculas; formato inválido é "perfil não encontrado". */
export function validateProfileUsername(raw) {
  const value = text(raw).trim().toLowerCase();
  if (!value || value.length > 30 || !/^[a-z0-9._-]+$/.test(value)) {
    throw new AppError(404, 'USER_NOT_FOUND', 'Usuário não encontrado.');
  }
  return value;
}

/**
 * Endereço de um link: aceita "linkedin.com/in/fulano" (coloca https:// na frente) e só libera
 * http e https. "javascript:", "data:", "mailto:" etc. são recusados: o link vira <a href> na tela
 * de outras pessoas, então um endereço assim seria um risco.
 * Devolve o endereço normalizado ou null se for inválido.
 */
export function normalizeLinkUrl(raw) {
  let value = text(raw).trim();
  if (!value || /\s/.test(value)) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(value) || /^[^/:]+:\d+(\/|$)/.test(value)) value = `https://${value}`; // sem protocolo (ou "site.com:8080")
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (url.username || url.password) return null;
  if (!url.hostname.includes('.') && url.hostname !== 'localhost') return null;
  return url.href;
}

function readContact(contato, fields) {
  const out = {};
  if (contato === null || typeof contato !== 'object' || Array.isArray(contato)) {
    fields.contato = 'Dados de contato inválidos.';
    return out;
  }

  if (has(contato, 'email')) {
    const email = text(contato.email).trim();
    if (!email) out.email = null;
    else if (chars(email) > PROFILE.emailMax) fields.email = `O e-mail deve ter no máximo ${PROFILE.emailMax} caracteres.`;
    else if (!EMAIL_REGEX.test(email)) fields.email = 'Informe um e-mail válido (ex.: nome@dominio.com).';
    else out.email = email.toLowerCase();
  }

  if (has(contato, 'telefone')) {
    const telefone = text(contato.telefone).trim();
    const digits = telefone.replace(/\D/g, '').length;
    if (!telefone) out.telefone = null;
    else if (chars(telefone) > PROFILE.telefoneMax) fields.telefone = `O telefone deve ter no máximo ${PROFILE.telefoneMax} caracteres.`;
    else if (!PHONE_REGEX.test(telefone) || digits < PROFILE.telefoneDigitosMin || digits > PROFILE.telefoneDigitosMax)
      fields.telefone = 'Informe um telefone válido (ex.: (11) 91234-5678).';
    else out.telefone = telefone;
  }

  if (has(contato, 'links')) {
    if (!Array.isArray(contato.links)) {
      fields.links = 'Lista de links inválida.';
    } else if (contato.links.length > PROFILE.linksMax) {
      fields.links = `Você pode adicionar no máximo ${PROFILE.linksMax} links.`;
    } else {
      const links = [];
      contato.links.forEach((item, index) => {
        const titulo = normalize(item?.titulo);
        const rawUrl = text(item?.url).trim();
        if (!titulo) fields[`links.${index}.titulo`] = 'Informe o nome do link (ex.: LinkedIn).';
        else if (chars(titulo) > PROFILE.linkTituloMax)
          fields[`links.${index}.titulo`] = `O nome do link deve ter no máximo ${PROFILE.linkTituloMax} caracteres.`;

        if (!rawUrl) fields[`links.${index}.url`] = 'Informe o endereço do link.';
        else {
          const url = normalizeLinkUrl(rawUrl);
          if (!url) fields[`links.${index}.url`] = 'Informe um endereço válido (ex.: https://linkedin.com/in/seu-perfil).';
          else if (chars(url) > PROFILE.linkUrlMax)
            fields[`links.${index}.url`] = `O endereço deve ter no máximo ${PROFILE.linkUrlMax} caracteres.`;
          else links.push({ titulo, url });
        }
      });
      out.links = links;
    }
  }
  return out;
}

/**
 * PATCH /api/perfil  { nome?, sobrenome?, sobreMim?, formacao?, contato?: { email?, telefone?, links? } }
 * Só o que veio no corpo é alterado (cada seção da tela salva sozinha). Texto em branco vira null
 * em "sobre mim", "formação", e-mail e telefone; nome e sobrenome nunca podem ficar vazios.
 */
export function validateProfileUpdate(body) {
  const fields = {};
  const out = {};

  if (has(body, 'nome')) {
    const nome = normalize(body.nome).replace(/\s+/g, ' ');
    if (!nome) fields.nome = 'Informe seu nome.';
    else if (chars(nome) > PROFILE.nomeMax) fields.nome = `O nome deve ter no máximo ${PROFILE.nomeMax} caracteres.`;
    else out.nome = nome;
  }
  if (has(body, 'sobrenome')) {
    const sobrenome = normalize(body.sobrenome).replace(/\s+/g, ' ');
    if (!sobrenome) fields.sobrenome = 'Informe seu sobrenome.';
    else if (chars(sobrenome) > PROFILE.sobrenomeMax)
      fields.sobrenome = `O sobrenome deve ter no máximo ${PROFILE.sobrenomeMax} caracteres.`;
    else out.sobrenome = sobrenome;
  }
  if (has(body, 'sobreMim')) {
    const value = normalize(body.sobreMim);
    if (chars(value) > PROFILE.sobreMimMax) fields.sobreMim = `O texto deve ter no máximo ${PROFILE.sobreMimMax} caracteres.`;
    else out.sobre_mim = value || null;
  }
  if (has(body, 'formacao')) {
    const value = normalize(body.formacao);
    if (chars(value) > PROFILE.formacaoMax) fields.formacao = `O texto deve ter no máximo ${PROFILE.formacaoMax} caracteres.`;
    else out.formacao = value || null;
  }
  const contato = has(body, 'contato') ? readContact(body.contato, fields) : null;

  if (!has(body, 'nome') && !has(body, 'sobrenome') && !has(body, 'sobreMim') && !has(body, 'formacao') && !has(body, 'contato')) {
    fields.perfil = 'Nenhuma alteração foi enviada.';
  }

  if (Object.keys(fields).length > 0) throw validation(fields);
  return { usuario: out, contato };
}

/** ?pagina=1 das listas de seguidores/seguindo (página inválida vira 1). */
export function validateListPage(query) {
  const raw = text(query?.pagina).trim();
  const page = /^\d+$/.test(raw) ? Number(raw) : 1;
  return { pagina: Number.isSafeInteger(page) && page >= 1 ? page : 1 };
}
