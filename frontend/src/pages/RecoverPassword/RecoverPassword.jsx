import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../../components/AuthLayout/AuthLayout.jsx';
import Button from '../../components/Button/Button.jsx';
import Input from '../../components/Input/Input.jsx';
import { FIELD_LIMITS, PASSWORD_RULES } from '../../config/validation.js';
import { ROUTES } from '../../config/routes.js';
import { parseRecoveryError, resetPassword, verifyIdentity } from '../../services/passwordRecoveryService.js';
import { formatCpf, onlyDigits } from '../../utils/formatters.js';
import { validateField } from '../../utils/validators.js';
import './RecoverPassword.css';

const STEP_VERIFY = 'verify';
const STEP_RESET = 'reset';

/**
 * Recuperar senha, em duas etapas na mesma página:
 *  1. "Recuperar senha": e-mail + CPF. O servidor confere e devolve um código temporário de uso único.
 *  2. "Nova senha": nova senha + confirmação. O servidor só aceita com esse código.
 * Depois de redefinir, vai para o login com uma mensagem de confirmação (mesmo padrão do cadastro: state na rota).
 *
 * Segurança: o código fica só em memória desta tela. A mensagem de erro da etapa 1 é a mesma para
 * "e-mail sem conta" e "CPF não confere" (o servidor não revela se a conta existe).
 */
export default function RecoverPassword() {
  const navigate = useNavigate();
  const formRef = useRef(null);
  const focusRef = useRef(null); // campo que deve receber o foco quando a tela terminar de atualizar

  const [step, setStep] = useState(STEP_VERIFY);
  const [token, setToken] = useState(null);
  const [verifiedEmail, setVerifiedEmail] = useState('');
  const [values, setValues] = useState({ email: '', cpf: '', senha: '', confirmarSenha: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  // Foco acessível depois de trocar de etapa ou de um erro do servidor (campos desabilitados não recebem foco).
  useEffect(() => {
    if (loading || !focusRef.current) return;
    const name = focusRef.current;
    focusRef.current = null;
    formRef.current?.elements[name]?.focus();
  }, [loading, step, formError, errors]);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: name === 'cpf' ? formatCpf(value) : value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  }

  // Valida ao sair do campo (sem reclamar de campo que a pessoa só atravessou com Tab).
  function handleBlur(event) {
    const { name } = event.target;
    // Indo para um botão (Verificar / Redefinir / Alterar dados): quem valida é o envio. Validar aqui faria
    // a mensagem de erro empurrar o botão para baixo ANTES do clique terminar, e o clique se perderia.
    if (event.relatedTarget?.closest?.('button')) return;
    if (!values[name] && !errors[name]) return;
    const next = { [name]: validateField(name, values) };
    if (name === 'senha' && values.confirmarSenha) next.confirmarSenha = validateField('confirmarSenha', values);
    setErrors((prev) => ({ ...prev, ...next }));
  }

  const firstInvalid = (names, found) => names.find((name) => found[name]);

  async function handleVerify(event) {
    event.preventDefault();
    setFormError('');

    const found = { email: validateField('email', values), cpf: validateField('cpf', values) };
    setErrors(found);
    const invalid = firstInvalid(['email', 'cpf'], found);
    if (invalid) {
      formRef.current?.elements[invalid]?.focus();
      return;
    }

    setLoading(true);
    try {
      const result = await verifyIdentity({ email: values.email.trim(), cpf: onlyDigits(values.cpf) });
      setToken(result.token);
      setVerifiedEmail(values.email.trim());
      setErrors({});
      setValues((prev) => ({ ...prev, senha: '', confirmarSenha: '' }));
      focusRef.current = 'senha';
      setStep(STEP_RESET);
    } catch (err) {
      const { message, fieldErrors } = parseRecoveryError(err);
      setFormError(message);
      setErrors((prev) => ({ ...prev, ...fieldErrors }));
      focusRef.current = ['email', 'cpf'].find((name) => fieldErrors[name]) ?? null;
    } finally {
      setLoading(false);
    }
  }

  async function handleReset(event) {
    event.preventDefault();
    setFormError('');

    const found = { senha: validateField('senha', values), confirmarSenha: validateField('confirmarSenha', values) };
    setErrors(found);
    const invalid = firstInvalid(['senha', 'confirmarSenha'], found);
    if (invalid) {
      formRef.current?.elements[invalid]?.focus();
      return;
    }

    setLoading(true);
    try {
      await resetPassword({ token, senha: values.senha });
      // Sucesso: volta ao login com o aviso (mesmo padrão do cadastro: state na navegação).
      navigate(ROUTES.login, { replace: true, state: { passwordReset: true } });
    } catch (err) {
      const { message, code, fieldErrors } = parseRecoveryError(err);
      if (code === 'RESET_TOKEN_INVALID') {
        // O código expirou ou já foi usado: recomeça pela verificação, com a explicação.
        setToken(null);
        setValues((prev) => ({ ...prev, senha: '', confirmarSenha: '' }));
        setErrors({});
        setFormError(message);
        focusRef.current = 'email';
        setStep(STEP_VERIFY);
      } else {
        setFormError(message);
        setErrors((prev) => ({ ...prev, ...fieldErrors }));
        focusRef.current = fieldErrors.senha ? 'senha' : null;
      }
    } finally {
      setLoading(false);
    }
  }

  // "Alterar dados": volta à etapa 1 (descarta o código; e-mail e CPF digitados continuam na tela).
  function backToVerify() {
    setToken(null);
    setStep(STEP_VERIFY);
    setErrors({});
    setFormError('');
    setValues((prev) => ({ ...prev, senha: '', confirmarSenha: '' }));
    focusRef.current = 'email';
  }

  const field = (name) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: handleChange,
    onBlur: handleBlur,
    disabled: loading,
    required: true,
    showLabel: true,
  });

  const isVerify = step === STEP_VERIFY;

  return (
    <AuthLayout title={isVerify ? 'Recuperar senha' : 'Nova senha'} logoLinksToLogin>
      {/* noValidate: mensagens próprias (em português e acessíveis) no lugar dos balões do navegador. */}
      {isVerify ? (
        <form key="verify" ref={formRef} onSubmit={handleVerify} noValidate>
          <p className="recover__intro">Informe o e-mail e o CPF cadastrados para confirmar sua identidade.</p>

          <Input label="E-mail" type="email" autoComplete="email" maxLength={FIELD_LIMITS.email} {...field('email')} />
          <Input
            label="CPF"
            inputMode="numeric"
            autoComplete="off"
            placeholder="000.000.000-00"
            maxLength={14}
            {...field('cpf')}
          />

          {/* role="alert": leitores de tela anunciam o erro geral */}
          {formError && (
            <p className="auth-alert" role="alert">
              {formError}
            </p>
          )}

          <Button type="submit" fullWidth loading={loading}>
            {loading ? 'Verificando...' : 'Verificar dados'}
          </Button>
        </form>
      ) : (
        <form key="reset" ref={formRef} onSubmit={handleReset} noValidate>
          <p className="recover__intro">
            Defina a nova senha da conta <strong className="recover__email">{verifiedEmail}</strong>.
            <br />
            <button type="button" className="recover__link" onClick={backToVerify} disabled={loading}>
              Alterar dados
            </button>
          </p>

          <Input
            label="Senha"
            type="password"
            autoComplete="new-password"
            maxLength={PASSWORD_RULES.maxLength}
            hint={`Mínimo de ${PASSWORD_RULES.minLength} caracteres.`}
            {...field('senha')}
          />
          <Input
            label="Confirmar senha"
            type="password"
            autoComplete="new-password"
            maxLength={PASSWORD_RULES.maxLength}
            {...field('confirmarSenha')}
          />

          {formError && (
            <p className="auth-alert" role="alert">
              {formError}
            </p>
          )}

          <Button type="submit" fullWidth loading={loading}>
            {loading ? 'Redefinindo...' : 'Redefinir senha'}
          </Button>
        </form>
      )}

      <p className="auth-link-row">
        Lembrou da senha? <Link to={ROUTES.login}>Voltar ao login</Link>
      </p>
    </AuthLayout>
  );
}
