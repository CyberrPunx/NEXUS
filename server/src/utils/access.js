import { AppError } from './AppError.js';

// Situações de acesso de um usuário. Quem decide é SEMPRE o servidor, com dados do banco.
export const ACCESS = {
  OK: 'OK', // pode usar o sistema
  RULE_PENDING: 'RULE_PENDING', // aluno ativo que ainda não aceitou a regra atual
  SUSPENDED: 'SUSPENDED', // aluno suspenso
  NO_RULE: 'NO_RULE', // aluno ativo, mas nenhum administrador cadastrou a regra
  UNAVAILABLE: 'UNAVAILABLE', // dados inconsistentes no banco (ex.: ALUNO sem linha em "aluno")
  DEACTIVATED: 'DEACTIVATED', // aluno que desativou a própria conta (pode reativar com e-mail e senha)
  ADMIN_DEACTIVATED: 'ADMIN_DEACTIVATED', // administrador desativado pelo administrador principal
};

/**
 * Decide o acesso. Função pura (sem banco), por isso fácil de testar.
 *
 * - usuario: { tipo_usuario, status_conta, aluno: { status } | null, adm: {...} | null }
 * - regraAtual: a regra mais recente (ou null se não existir nenhuma)
 * - aceitou: true se o aluno já aceitou a regra atual
 *
 * Administrador NÃO passa pelas regras de comunidade: precisa entrar mesmo sem
 * regra cadastrada, senão ninguém conseguiria criar a primeira.
 */
export function decideAccess(usuario, regraAtual, aceitou) {
  const deactivated = usuario.status_conta === 'DESATIVADA';

  if (usuario.tipo_usuario === 'ADM') {
    if (!usuario.adm) return ACCESS.UNAVAILABLE;
    return deactivated ? ACCESS.ADMIN_DEACTIVATED : ACCESS.OK;
  }

  if (usuario.tipo_usuario === 'ALUNO') {
    if (!usuario.aluno) return ACCESS.UNAVAILABLE;
    // Conta desativada vem ANTES da suspensão: a pessoa pode reativar, mas se estiver suspensa
    // continua barrada pela suspensão logo depois da reativação.
    if (deactivated) return ACCESS.DEACTIVATED;
    if (usuario.aluno.status === 'SUSPENSO') return ACCESS.SUSPENDED; // vem antes da regra
    if (usuario.aluno.status !== 'ATIVO') return ACCESS.UNAVAILABLE;
    if (!regraAtual) return ACCESS.NO_RULE;
    return aceitou ? ACCESS.OK : ACCESS.RULE_PENDING;
  }

  return ACCESS.UNAVAILABLE;
}

// Erros padronizados (o frontend reconhece pelo "code").
export const invalidCredentialsError = () =>
  new AppError(401, 'INVALID_CREDENTIALS', 'E-mail ou senha incorretos.');

export const unauthenticatedError = () =>
  new AppError(401, 'UNAUTHENTICATED', 'Sessão inválida ou expirada. Faça login novamente.');

// Transforma uma situação de acesso em erro (ou null quando está tudo certo).
export function accessError(access) {
  switch (access) {
    case ACCESS.SUSPENDED:
      return new AppError(
        403,
        'ACCOUNT_SUSPENDED',
        'Sua conta está suspensa no momento. Entre em contato com o administrador da sua instituição para solicitar a liberação do acesso.',
      );
    case ACCESS.NO_RULE:
      return new AppError(
        503,
        'COMMUNITY_RULE_UNAVAILABLE',
        'O acesso está temporariamente indisponível, pois o administrador ainda não cadastrou a regra da comunidade. Tente novamente mais tarde.',
      );
    case ACCESS.RULE_PENDING:
      return new AppError(
        403,
        'RULE_ACCEPTANCE_REQUIRED',
        'É necessário ler e aceitar a regra da comunidade para continuar.',
      );
    case ACCESS.UNAVAILABLE:
      return new AppError(
        403,
        'ACCOUNT_UNAVAILABLE',
        'Conta indisponível no momento. Entre em contato com o administrador da sua instituição.',
      );
    case ACCESS.DEACTIVATED:
      return new AppError(
        403,
        'ACCOUNT_DEACTIVATED',
        'Sua conta está desativada. Você pode reativá-la para voltar a usar o Nexus.',
      );
    case ACCESS.ADMIN_DEACTIVATED:
      return new AppError(
        403,
        'ADMIN_ACCOUNT_DEACTIVATED',
        'Sua conta de administrador está desativada. Procure o administrador principal para reativá-la.',
      );
    default:
      return null;
  }
}