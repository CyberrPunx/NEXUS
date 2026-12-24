import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import { prisma } from '../lib/prisma.js';
import { AppError } from '../utils/AppError.js';
import { ACCESS, accessError, decideAccess, invalidCredentialsError } from '../utils/access.js';
import { getCurrentRule, hasAcceptedRule, toPublicRule } from './regraComunidade.service.js';

// Hash "de mentira", usado quando o e-mail não existe: assim a resposta leva o mesmo
// tempo que uma verificação de senha de verdade, e o tempo não revela quais e-mails existem.
const DUMMY_HASH = await argon2.hash(randomBytes(16).toString('hex'));

// O que lemos do usuário (NUNCA inclui cpf; a senha só é lida no login).
const USER_SELECT = {
  idUSUARIO: true,
  nome: true,
  sobrenome: true,
  username: true,
  email: true,
  imagem: true,
  tipo_usuario: true,
  status_conta: true,
  aluno: { select: { status: true } },
  adm: { select: { USUARIO_idUSUARIO: true } },
};

// Dados do usuário que podem ir para o frontend.
const toPublicUser = (usuario) => ({
  id: usuario.idUSUARIO,
  nome: usuario.nome,
  sobrenome: usuario.sobrenome,
  username: usuario.username,
  email: usuario.email,
  imagem: usuario.imagem,
  tipo_usuario: usuario.tipo_usuario,
});

// Descobre a situação de acesso (consulta a regra só para aluno ativo).
async function resolveAccess(usuario) {
  let regra = null;
  let aceitou = false;

  if (usuario.tipo_usuario === 'ALUNO' && usuario.aluno?.status === 'ATIVO') {
    regra = await getCurrentRule();
    if (regra) aceitou = await hasAcceptedRule(usuario.idUSUARIO, regra.idREGRA_COMUNIDADE);
  }

  return { access: decideAccess(usuario, regra, aceitou), regra };
}

// Confere e-mail e senha. Devolve o usuário (com a senha, que não sai daqui) ou lança 401 genérico.
// Roda o Argon2 mesmo quando o e-mail não existe, para não revelar quais e-mails existem pelo tempo.
async function checkCredentials({ email, senha }) {
  const usuario = await prisma.usuario.findUnique({
    where: { email },
    select: { ...USER_SELECT, senha: true },
  });

  const passwordOk = await argon2.verify(usuario?.senha ?? DUMMY_HASH, senha).catch(() => false);
  if (!usuario || !passwordOk) throw invalidCredentialsError();
  return usuario;
}

// Parte final do login e da reativação: decide o acesso e monta a resposta.
async function finishLogin(usuario) {
  const { access, regra } = await resolveAccess(usuario);
  if (access !== ACCESS.OK && access !== ACCESS.RULE_PENDING) throw accessError(access);

  return {
    user: toPublicUser(usuario),
    regraPendente: access === ACCESS.RULE_PENDING ? toPublicRule(regra) : null,
  };
}

/**
 * Valida o login. Ordem das decisões:
 *  1. credenciais erradas      -> 401 (mensagem genérica)
 *  2. conta desativada         -> 403 ACCOUNT_DEACTIVATED (aluno: pode reativar) ou
 *                                 403 ADMIN_ACCOUNT_DEACTIVATED (administrador: não reativa sozinho)
 *  3. aluno suspenso           -> 403 ACCOUNT_SUSPENDED
 *  4. sem regra cadastrada     -> 503 COMMUNITY_RULE_UNAVAILABLE (só para aluno)
 *  5. regra ainda não aceita   -> sucesso com "regraPendente" (acesso limitado)
 *  6. tudo certo               -> sucesso
 * O estado da conta só é revelado DEPOIS de a senha estar correta.
 */
export async function login(credentials) {
  return finishLogin(await checkCredentials(credentials));
}

/**
 * Reativa a conta de um ALUNO que a desativou (e-mail + senha) e já devolve o login pronto.
 *  - credenciais erradas             -> 401 (igual ao login)
 *  - administrador desativado        -> 403 ADMIN_ACCOUNT_DEACTIVATED (só o administrador principal reativa)
 *  - conta que não está desativada   -> 409 ACCOUNT_NOT_DEACTIVATED
 * Se o aluno também estiver suspenso, a conta é reativada, mas o login continua barrado
 * pela suspensão (403 ACCOUNT_SUSPENDED).
 */
export async function reactivateAccount(credentials) {
  const usuario = await checkCredentials(credentials);

  if (usuario.tipo_usuario === 'ADM') {
    if (usuario.status_conta === 'DESATIVADA') throw accessError(ACCESS.ADMIN_DEACTIVATED);
    throw notDeactivatedError();
  }
  if (usuario.status_conta !== 'DESATIVADA') throw notDeactivatedError();

  // UPDATE condicional: se dois pedidos chegarem juntos, só um troca o estado.
  const { count } = await prisma.usuario.updateMany({
    where: { idUSUARIO: usuario.idUSUARIO, status_conta: 'DESATIVADA' },
    data: { status_conta: 'ATIVA' },
  });
  if (count === 0) throw notDeactivatedError();

  return finishLogin({ ...usuario, status_conta: 'ATIVA' });
}

const notDeactivatedError = () =>
  new AppError(409, 'ACCOUNT_NOT_DEACTIVATED', 'Esta conta não está desativada. Entre normalmente.');

/**
 * Estado atual de quem tem uma sessão (usado pelo middleware e por /auth/me).
 * Lido do banco a cada requisição: suspensão e regra nova valem imediatamente.
 * Devolve null se o usuário não existe mais.
 */
export async function getSessionState(userId) {
  const usuario = await prisma.usuario.findUnique({
    where: { idUSUARIO: userId },
    select: USER_SELECT,
  });
  if (!usuario) return null;

  const { access, regra } = await resolveAccess(usuario);
  return { user: toPublicUser(usuario), access, regra };
}