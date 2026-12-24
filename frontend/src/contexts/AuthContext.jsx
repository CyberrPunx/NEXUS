import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import * as accountService from '../services/accountService.js';
import { SESSION_ENDED_EVENT } from '../services/api.js';
import * as authService from '../services/authService.js';
import { ACCOUNT_NOTICE } from '../utils/accountNotice.js';

const AuthContext = createContext(null);

const ANONYMOUS = { status: 'anonymous', user: null, pendingRule: null, endedReason: null };

/**
 * Estado da sessão. Quem decide o acesso é SEMPRE o servidor; aqui só refletimos a resposta dele.
 *
 * status:
 *  - 'checking'      verificando se já existe sessão (ao abrir/recarregar a página)
 *  - 'anonymous'     sem sessão
 *  - 'pending'       logado, mas o aluno ainda precisa aceitar a regra da comunidade
 *                    (o servidor NÃO libera as rotas protegidas nesse estado)
 *  - 'authenticated' acesso liberado
 *
 * endedReason: só no estado 'anonymous', quando a sessão acabou por conta desativada (ACCOUNT_NOTICE.*);
 * o ProtectedRoute leva esse motivo ao Login, que explica o que aconteceu.
 *
 * O usuário fica só em memória. A sessão de verdade é o cookie httpOnly,
 * por isso restauramos o estado chamando GET /api/auth/me ao carregar.
 */
export function AuthProvider({ children }) {
  const [session, setSession] = useState({ status: 'checking', user: null, pendingRule: null, endedReason: null });

  // Aplica uma resposta { user, regraPendente } do servidor.
  const applySession = useCallback((data) => {
    if (!data?.user) {
      setSession(ANONYMOUS);
      return;
    }
    setSession({
      status: data.regraPendente ? 'pending' : 'authenticated',
      user: data.user,
      pendingRule: data.regraPendente ?? null,
      endedReason: null,
    });
  }, []);

  // Restaura a sessão ao carregar a página.
  useEffect(() => {
    let cancelled = false;

    authService
      .getMe()
      .then((data) => {
        if (!cancelled) applySession(data);
      })
      .catch(() => {
        // Sem sessão (401), conta bloqueada ou servidor fora do ar: segue como visitante.
        if (!cancelled) setSession(ANONYMOUS);
      });

    return () => {
      cancelled = true;
    };
  }, [applySession]);

  // O servidor encerrou a sessão porque a conta foi desativada (outra aba, ou administrador desativado).
  useEffect(() => {
    function handleSessionEnded(event) {
      setSession({ ...ANONYMOUS, endedReason: event.detail?.code ?? ACCOUNT_NOTICE.deactivated });
    }
    window.addEventListener(SESSION_ENDED_EVENT, handleSessionEnded);
    return () => window.removeEventListener(SESSION_ENDED_EVENT, handleSessionEnded);
  }, []);

  const login = useCallback(
    async (credentials) => {
      const data = await authService.login(credentials);
      applySession(data);
      return data;
    },
    [applySession],
  );

  // Aluno com conta desativada: reativa e já entra (como o login).
  const reactivate = useCallback(
    async (credentials) => {
      const data = await authService.reactivateAccount(credentials);
      applySession(data);
      return data;
    },
    [applySession],
  );

  // O aluno desativa a PRÓPRIA conta. O servidor encerra a sessão; aqui a tela também a encerra,
  // e o ProtectedRoute leva ao Login com o aviso. Se der erro (senha errada...), nada muda.
  const deactivateAccount = useCallback(async ({ senhaAtual }) => {
    await accountService.deactivateAccount({ senhaAtual });
    setSession({ ...ANONYMOUS, endedReason: ACCOUNT_NOTICE.selfDeactivated });
  }, []);

  const acceptRule = useCallback(
    async (regraId) => {
      const data = await authService.acceptRule(regraId);
      applySession(data);
      return data;
    },
    [applySession],
  );

  // Busca de novo o estado no servidor (ex.: a regra foi atualizada enquanto o aluno lia).
  const refreshSession = useCallback(async () => {
    const data = await authService.getMe();
    applySession(data);
    return data;
  }, [applySession]);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      /* sem conexão: mesmo assim encerramos a sessão na tela */
    }
    setSession(ANONYMOUS);
  }, []);

  const value = useMemo(
    () => ({ ...session, login, reactivate, deactivateAccount, acceptRule, refreshSession, logout }),
    [session, login, reactivate, deactivateAccount, acceptRule, refreshSession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth deve ser usado dentro de <AuthProvider>');
  return context;
}