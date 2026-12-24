// Cliente HTTP único da aplicação.
const API_URL = import.meta.env.VITE_API_URL ?? '';

/**
 * Erro de chamada à API.
 * O backend responde erros SEMPRE neste formato:
 *   { "error": { "code": "...", "message": "...", "fields": { campo: "mensagem" } } }
 * - status: código HTTP (0 = falha de rede / backend inacessível)
 * - code: código estável do backend (ex.: 'EMAIL_ALREADY_EXISTS')
 * - data: corpo bruto da resposta (os erros por campo ficam em data.error.fields)
 */
// Quando uma chamada (fora de /api/auth/) volta com um destes códigos, a conta foi desativada em outro
// lugar (outra aba, ou o administrador principal desativou um administrador) ou o aluno foi suspenso
// por um administrador: o servidor já encerrou a sessão. O AuthContext escuta este evento e leva a
// pessoa ao Login com uma explicação.
export const SESSION_ENDED_EVENT = 'nexus:session-ended';
const SESSION_ENDING_CODES = new Set(['ACCOUNT_DEACTIVATED', 'ADMIN_ACCOUNT_DEACTIVATED', 'ACCOUNT_SUSPENDED']);

export class ApiError extends Error {
  constructor(message, { status = 0, code = null, data = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.data = data;
  }
}

export async function apiRequest(path, { method = 'GET', body } = {}) {
  // FormData (ex.: upload de imagem): o navegador define o Content-Type
  // com o "boundary" correto; NÃO podemos defini-lo nem usar JSON.stringify.
  const isFormData = body instanceof FormData;

  let response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers: body && !isFormData ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? (isFormData ? body : JSON.stringify(body)) : undefined,
      // Envia/recebe o cookie de sessão httpOnly.
      // O backend já permite CORS com credenciais para o frontend.
      credentials: 'include',
    });
  } catch {
    throw new ApiError('Não foi possível conectar ao servidor. Tente novamente.');
  }

  // Resposta pode não ter corpo JSON (ex.: 204, ou erro de um proxy em HTML)
  let data = null;
  try {
    data = await response.json();
  } catch {
    /* sem corpo JSON */
  }

  if (!response.ok) {
    const code = data?.error?.code ?? null;
    if (SESSION_ENDING_CODES.has(code) && !path.startsWith('/api/auth/')) {
      window.dispatchEvent(new CustomEvent(SESSION_ENDED_EVENT, { detail: { code } }));
    }
    // Formato do backend: data.error.{message, code}.
    // data.message fica só como reserva para respostas fora do padrão.
    throw new ApiError(
      data?.error?.message ?? data?.message ?? 'Ocorreu um erro inesperado.',
      {
        status: response.status,
        code: data?.error?.code ?? null,
        data,
      }
    );
  }

  return data;
}