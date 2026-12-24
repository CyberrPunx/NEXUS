import { SESSION_COOKIE, clearSessionCookie, readSessionToken } from '../lib/session.js';
import { getSessionState } from '../services/auth.service.js';
import { ACCESS, accessError, unauthenticatedError } from '../utils/access.js';

const CLOSES_SESSION = new Set([
  ACCESS.SUSPENDED,
  ACCESS.UNAVAILABLE,
  ACCESS.DEACTIVATED,
  ACCESS.ADMIN_DEACTIVATED,
]);

// Proteção de rotas. É AQUI que o acesso é realmente barrado (e não no frontend):
// a cada requisição o servidor confere no banco se o usuário existe, não está suspenso
// e (aluno) aceitou a regra atual. Marcar um checkbox na tela não libera nada.
function authenticate({ allowRulePending = false } = {}) {
  return async (req, res, next) => {
    const token = req.cookies?.[SESSION_COOKIE];
    const userId = readSessionToken(token);

    if (!userId) {
      if (token) clearSessionCookie(res); // havia cookie, mas inválido/expirado: limpa
      throw unauthenticatedError();
    }

    const state = await getSessionState(userId);
    if (!state) {
      clearSessionCookie(res); // o usuário não existe mais
      throw unauthenticatedError();
    }

    const allowed =
      state.access === ACCESS.OK || (allowRulePending && state.access === ACCESS.RULE_PENDING);

    if (!allowed) {
      // Suspensão, desativação e conta inconsistente encerram a sessão; "sem regra" e "regra pendente" não.
      if (CLOSES_SESSION.has(state.access)) {
        clearSessionCookie(res);
      }
      throw accessError(state.access);
    }

    req.auth = state; // { user, access, regra }
    next();
  };
}

// Páginas/rotas protegidas: exige acesso COMPLETO (aluno que já aceitou a regra, ou admin).
export const requireAuth = authenticate();

// Só para /auth/me e o aceite da regra: aceita também o aluno que ainda vai aceitar a regra.
export const requireSession = authenticate({ allowRulePending: true });