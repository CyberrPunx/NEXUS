// Conta desativada (USUARIO.status_conta = 'DESATIVADA'): regras de exibição num só lugar.
// A foto de uma conta desativada NUNCA vai para o frontend (ele mostra o ícone padrão no lugar).

export const isDeactivated = (usuario) => usuario?.status_conta === 'DESATIVADA';

/** Foto que pode ser exibida: null quando a conta está desativada. */
export const visibleImage = (usuario) => (isDeactivated(usuario) ? null : (usuario?.imagem ?? null));
