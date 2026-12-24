import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import AuthLayout from '../../components/AuthLayout/AuthLayout.jsx';
import Button from '../../components/Button/Button.jsx';
import CommunityRuleModal from '../../components/CommunityRuleModal/CommunityRuleModal.jsx';
import Input from '../../components/Input/Input.jsx';
import NoticeModal from '../../components/NoticeModal/NoticeModal.jsx';
import ReactivateAccountModal from '../../components/ReactivateAccountModal/ReactivateAccountModal.jsx';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { HOME_BY_ROLE, ROUTES } from '../../config/routes.js';
import { ACCOUNT_NOTICE, accountNoticeMessage } from '../../utils/accountNotice.js';

const EMAIL_FIELD_ID = 'login-email';

// Erros do servidor que viram um modal de aviso (o texto vem do próprio servidor).
const NOTICE_TITLES = {
  ACCOUNT_SUSPENDED: 'Conta suspensa',
  ADMIN_ACCOUNT_DEACTIVATED: 'Conta desativada', // administrador desativado: sem botão de reativar
  COMMUNITY_RULE_UNAVAILABLE: 'Acesso indisponível',
};

// Se acontecerem ao aceitar a regra, a sessão não serve mais: encerramos o login.
const SESSION_ENDING_CODES = new Set([
  'UNAUTHENTICATED',
  'ACCOUNT_SUSPENDED',
  'COMMUNITY_RULE_UNAVAILABLE',
  'ACCOUNT_UNAVAILABLE',
]);

export default function Login() {
  const location = useLocation();
  const { status, user, pendingRule, login, reactivate, acceptRule, refreshSession, logout } = useAuth();

  // A tela "Criar conta" redireciona para cá com este estado após o sucesso.
  const accountCreated = Boolean(location.state?.accountCreated);

  // A tela "Recuperar senha" redireciona para cá com este estado após redefinir a senha.
  const passwordReset = Boolean(location.state?.passwordReset);

  // Chegou aqui porque a conta foi desativada (por ela mesma, em outra aba ou por um administrador).
  const endedNotice = accountNoticeMessage(location.state?.accountNotice);
  const endedIsSelf = location.state?.accountNotice === ACCOUNT_NOTICE.selfDeactivated;

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [deactivatedMessage, setDeactivatedMessage] = useState(''); // modal "Conta desativada" (só de aluno)
  const [reactivating, setReactivating] = useState(false);
  const [reactivateError, setReactivateError] = useState('');
  const [notice, setNotice] = useState(null); // { title, message } do modal de aviso
  const [ruleNotice, setRuleNotice] = useState(''); // aviso dentro do modal da regra

  // Já logado e com acesso liberado: vai direto para a página inicial do perfil.
  if (status === 'authenticated') {
    return <Navigate to={HOME_BY_ROLE[user.tipo_usuario] ?? ROUTES.profile} replace />;
  }

  // Erro de login/aceite: vira modal de aviso (suspenso, sem regra) ou mensagem no formulário.
  function showError(err) {
    const title = NOTICE_TITLES[err.code];
    if (title) setNotice({ title, message: err.message });
    else setError(err.message);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login({ email: email.trim(), senha });
      setSenha(''); // não mantém a senha na tela depois de validada
      // Acesso liberado -> o redirecionamento acontece no início deste componente.
      // Regra pendente -> o modal da regra abre sozinho (pendingRule).
    } catch (err) {
      // Conta de aluno desativada: o servidor só diz isso depois de conferir a senha, então já
      // podemos oferecer a reativação (modal) com os mesmos dados. Administrador desativado não se
      // reativa sozinho: cai no aviso comum.
      if (err.code === 'ACCOUNT_DEACTIVATED') {
        setReactivateError('');
        setDeactivatedMessage(err.message);
      } else {
        showError(err);
      }
    } finally {
      setLoading(false);
    }
  }

  // Reativa a conta com o e-mail e a senha digitados e já entra (ou abre a regra pendente).
  async function handleReactivate() {
    setReactivateError('');
    setReactivating(true);

    try {
      await reactivate({ email: email.trim(), senha });
      setSenha('');
      setDeactivatedMessage('');
    } catch (err) {
      if (!err.code || err.status >= 500) {
        // Rede/servidor: a janela continua aberta para tentar de novo.
        setReactivateError(err.message);
      } else {
        // Qualquer outro motivo (conta suspensa, senha que mudou...): fecha e mostra como no login.
        setDeactivatedMessage('');
        showError(err);
      }
    } finally {
      setReactivating(false);
    }
  }

  async function handleAcceptRule(regraId) {
    setRuleNotice('');

    try {
      await acceptRule(regraId); // sucesso: status vira 'authenticated' e a página redireciona
    } catch (err) {
      // A regra mudou enquanto o aluno lia: busca a nova e avisa.
      if (err.code === 'RULE_OUTDATED') {
        try {
          await refreshSession();
          setRuleNotice(err.message);
        } catch (refreshError) {
          await logout();
          showError(refreshError);
        }
        return;
      }

      // Sessão inválida, conta suspensa, etc.: encerra o login e mostra o motivo.
      if (SESSION_ENDING_CODES.has(err.code)) {
        await logout();
        showError(err);
        return;
      }

      throw err; // erro de rede/servidor: o modal mostra a mensagem e o aluno pode tentar de novo
    }
  }

  // X ou Esc no modal da regra: cancela o login (apaga a sessão "pela metade").
  async function handleCancelRule() {
    setRuleNotice('');
    await logout();
    document.getElementById(EMAIL_FIELD_ID)?.focus();
  }

  return (
    <AuthLayout title="Faça o Login">
      {/* role="status": leitores de tela anunciam a confirmação */}
      {accountCreated && (
        <p className="auth-alert auth-alert--success" role="status">
          Conta criada com sucesso! Faça login para continuar.
        </p>
      )}

      {endedNotice && (
        <p className={`auth-alert${endedIsSelf ? ' auth-alert--success' : ''}`} role={endedIsSelf ? 'status' : 'alert'}>
          {endedNotice}
        </p>
      )}

      {passwordReset && (
        <p className="auth-alert auth-alert--success" role="status">
          Senha redefinida com sucesso! Entre com a nova senha.
        </p>
      )}

      <form onSubmit={handleSubmit}>
        <Input
          id={EMAIL_FIELD_ID}
          label="E-mail"
          type="email"
          name="email"
          placeholder="E-mail"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <Input
          label="Senha"
          type="password"
          name="senha"
          placeholder="Senha"
          autoComplete="current-password"
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          required
        />

        {/* role="alert": leitores de tela anunciam o erro */}
        {error && (
          <p className="auth-alert" role="alert">
            {error}
          </p>
        )}

        <Button type="submit" fullWidth loading={loading}>
          {loading ? 'Entrando...' : 'Entrar'}
        </Button>
      </form>

      <p className="auth-link-row">
        Não tem uma conta? <Link to={ROUTES.createAccount}>Criar Conta</Link>
      </p>
      <p className="auth-link-row">
        Esqueceu sua senha? <Link to={ROUTES.recoverPassword}>Recuperar Senha</Link>
      </p>

      <NoticeModal
        open={Boolean(notice)}
        title={notice?.title ?? ''}
        message={notice?.message ?? ''}
        onClose={() => setNotice(null)}
      />

      {deactivatedMessage && (
        <ReactivateAccountModal
          message={deactivatedMessage}
          busy={reactivating}
          error={reactivateError}
          onReactivate={handleReactivate}
          onClose={() => setDeactivatedMessage('')}
        />
      )}

      {status === 'pending' && pendingRule && (
        <CommunityRuleModal
          key={pendingRule.id}
          rule={pendingRule}
          notice={ruleNotice}
          onAccept={handleAcceptRule}
          onCancel={handleCancelRule}
        />
      )}
    </AuthLayout>
  );
}