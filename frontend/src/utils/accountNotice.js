// Avisos que o Login mostra quando a pessoa chega por causa de uma conta desativada ou suspensa.
// O motivo viaja em location.state.accountNotice (ver AuthContext e ProtectedRoute).

export const ACCOUNT_NOTICE = {
  selfDeactivated: 'SELF_DEACTIVATED', // acabou de desativar a própria conta
  deactivated: 'ACCOUNT_DEACTIVATED', // a conta foi desativada em outro lugar (outra aba)
  adminDeactivated: 'ADMIN_ACCOUNT_DEACTIVATED', // administrador desativado pelo administrador principal
  suspended: 'ACCOUNT_SUSPENDED', // aluno suspenso por um administrador enquanto usava o sistema
};

const MESSAGES = {
  [ACCOUNT_NOTICE.selfDeactivated]:
    'Sua conta foi desativada. Para voltar, entre com seu e-mail e senha e escolha "Reativar conta".',
  [ACCOUNT_NOTICE.deactivated]:
    'Sua conta está desativada. Para voltar, entre com seu e-mail e senha e escolha "Reativar conta".',
  [ACCOUNT_NOTICE.adminDeactivated]:
    'Sua conta de administrador foi desativada. Procure o administrador principal para reativá-la.',
  [ACCOUNT_NOTICE.suspended]:
    'Sua conta foi suspensa. Entre em contato com o administrador da sua instituição para solicitar a liberação do acesso.',
};

/** Texto do aviso para o motivo recebido (ou '' se não houver aviso). */
export function accountNoticeMessage(notice) {
  return MESSAGES[notice] ?? '';
}
