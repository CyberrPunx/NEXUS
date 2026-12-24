import { useEffect, useId, useRef, useState } from 'react';
import { FIELD_LIMITS, PASSWORD_RULES } from '../../config/validation.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import ConfirmDialog from '../../components/PostDialogs/ConfirmDialog.jsx';
import { changeEmail, changePassword, changeUsername, parseAccountError } from '../../services/accountService.js';
import { validateAccountField, validateAccountFields } from '../../utils/accountValidators.js';
import SettingsField from './SettingsField.jsx';
import SettingsPage from './SettingsPage.jsx';
import './Account.css';

/**
 * Controle de um formulário da página: valores, erros por campo, aviso geral, envio.
 *  - validateAll(values): { campo: mensagem } (vazio = pode enviar)
 *  - submit(values): chama a API e devolve { message, nextValues }
 *  - dependents: ao sair de um campo, também revalida estes (ex.: nova senha -> confirmação)
 */
function useAccountForm({ initialValues, fieldOrder, transforms = {}, dependents = {}, validateAll, submit }) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  const formRef = useRef(null);
  const pendingFocus = useRef(null);

  // Enquanto envia, os campos ficam desabilitados e não aceitam foco;
  // por isso o foco no erro do servidor só acontece depois que saving volta a false.
  useEffect(() => {
    if (saving || !pendingFocus.current) return;
    const name = pendingFocus.current;
    pendingFocus.current = null;
    formRef.current?.elements[name]?.focus();
  }, [saving]);

  function handleChange(event) {
    const { name, value } = event.target;
    const nextValue = transforms[name] ? transforms[name](value) : value;
    setNotice('');
    setValues((previous) => ({ ...previous, [name]: nextValue }));
    if (errors[name]) setErrors((previous) => ({ ...previous, [name]: '' }));
  }

  // Um erro já exibido só some quando a pessoa edita o campo (limpar no blur faria o layout pular
  // e o clique no botão se perderia).
  function handleBlur(event) {
    const { name } = event.target;
    if (errors[name] || !values[name]) return;

    const next = { [name]: validateAccountField(name, values) };
    for (const other of dependents[name] ?? []) {
      if (values[other]) next[other] = validateAccountField(other, values);
    }
    setErrors((previous) => ({ ...previous, ...next }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    setNotice('');

    const nextErrors = validateAll(values);
    setErrors(nextErrors);
    const firstInvalid = fieldOrder.find((name) => nextErrors[name]);
    if (firstInvalid) {
      formRef.current?.elements[firstInvalid]?.focus();
      return;
    }

    setSaving(true);
    try {
      const result = await submit(values);
      setValues(result.nextValues);
      setErrors({});
      setNotice(result.message);
    } catch (error) {
      const { message, fieldErrors } = parseAccountError(error);
      setFormError(message);
      setErrors((previous) => ({ ...previous, ...fieldErrors }));
      pendingFocus.current = fieldOrder.find((name) => fieldErrors[name]) ?? null;
    } finally {
      setSaving(false);
    }
  }

  // Props comuns a todos os campos
  const field = (name) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: handleChange,
    onBlur: handleBlur,
    disabled: saving,
    required: true,
  });

  return { formRef, field, saving, formError, notice, handleSubmit };
}

// Moldura de cada bloco (usuário, e-mail, senha): título, texto de apoio, avisos e botão.
function AccountSection({ id, title, description, form, buttonLabel, children }) {
  return (
    <section className="account__card" aria-labelledby={`${id}-title`}>
      <h3 id={`${id}-title`} className="account__card-title">
        {title}
      </h3>
      <p className="account__card-text">{description}</p>

      <form ref={form.formRef} className="account__form" onSubmit={form.handleSubmit} noValidate>
        {children}

        {form.notice && (
          <p className="settings-notice settings-notice--success" role="status">
            {form.notice}
          </p>
        )}
        {form.formError && (
          <p className="settings-notice settings-notice--error" role="alert">
            {form.formError}
          </p>
        )}

        <div>
          <button type="submit" className="settings-btn settings-btn--primary" disabled={form.saving}>
            {form.saving ? 'Salvando…' : buttonLabel}
          </button>
        </div>
      </form>
    </section>
  );
}

function UsernameSection({ user, refreshSession }) {
  const form = useAccountForm({
    initialValues: { username: user.username },
    fieldOrder: ['username'],
    // Sempre minúsculo e sem espaços, como no cadastro.
    transforms: { username: (value) => value.toLowerCase().replace(/\s/g, '') },
    validateAll: (values) => {
      const errors = validateAccountFields(['username'], values);
      if (!errors.username && values.username.trim().toLowerCase() === user.username) {
        errors.username = 'Este já é o seu nome de usuário.';
      }
      return errors;
    },
    submit: async (values) => {
      const { user: updated } = await changeUsername({ username: values.username.trim().toLowerCase() });
      await refreshSession().catch(() => {}); // a troca já valeu; se falhar, a tela atualiza ao recarregar
      return { message: `Nome de usuário alterado para @${updated.username}.`, nextValues: { username: updated.username } };
    },
  });

  return (
    <AccountSection
      id="account-username"
      title="Nome de usuário"
      description="É como as pessoas encontram e mencionam você. Você pode trocar quando quiser; o nome antigo fica livre para outras pessoas."
      form={form}
      buttonLabel="Salvar nome de usuário"
    >
      <SettingsField
        label="Nome de usuário"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={FIELD_LIMITS.username}
        hint="De 3 a 30 caracteres: letras minúsculas, números, ponto, underline ou hífen."
        {...form.field('username')}
      />
    </AccountSection>
  );
}

function EmailSection({ user, refreshSession }) {
  const form = useAccountForm({
    initialValues: { email: '', senhaAtual: '' },
    fieldOrder: ['email', 'senhaAtual'],
    validateAll: (values) => {
      const errors = validateAccountFields(['email', 'senhaAtual'], values);
      if (!errors.email && values.email.trim().toLowerCase() === user.email) {
        errors.email = 'Este já é o seu e-mail.';
      }
      return errors;
    },
    submit: async (values) => {
      const { user: updated } = await changeEmail({ email: values.email.trim(), senhaAtual: values.senhaAtual });
      await refreshSession().catch(() => {});
      return { message: `E-mail alterado para ${updated.email}. Use o novo e-mail para entrar.`, nextValues: { email: '', senhaAtual: '' } };
    },
  });

  return (
    <AccountSection
      id="account-email"
      title="E-mail"
      description={`E-mail atual: ${user.email}. É com ele que você entra no Nexus. Por segurança, confirme com a sua senha.`}
      form={form}
      buttonLabel="Salvar e-mail"
    >
      <SettingsField
        label="Novo e-mail"
        type="email"
        autoComplete="email"
        maxLength={FIELD_LIMITS.email}
        {...form.field('email')}
      />
      <SettingsField
        label="Senha atual"
        type="password"
        autoComplete="current-password"
        maxLength={PASSWORD_RULES.maxLength}
        {...form.field('senhaAtual')}
      />
    </AccountSection>
  );
}

function PasswordSection() {
  const empty = { senhaAtual: '', novaSenha: '', confirmarSenha: '' };
  const names = ['senhaAtual', 'novaSenha', 'confirmarSenha'];

  const form = useAccountForm({
    initialValues: empty,
    fieldOrder: names,
    dependents: { novaSenha: ['confirmarSenha'] },
    validateAll: (values) => validateAccountFields(names, values),
    submit: async (values) => {
      // "Confirmar senha" é só conferência da tela e não vai para o servidor.
      await changePassword({ senhaAtual: values.senhaAtual, novaSenha: values.novaSenha });
      return { message: 'Senha alterada. Use a nova senha no próximo login.', nextValues: empty };
    },
  });

  return (
    <AccountSection
      id="account-password"
      title="Senha"
      description="Escolha uma senha que você não use em outros lugares. Confirme com a senha atual."
      form={form}
      buttonLabel="Salvar senha"
    >
      <SettingsField
        label="Senha atual"
        type="password"
        autoComplete="current-password"
        maxLength={PASSWORD_RULES.maxLength}
        {...form.field('senhaAtual')}
      />
      <SettingsField
        label="Nova senha"
        type="password"
        autoComplete="new-password"
        maxLength={PASSWORD_RULES.maxLength}
        hint={`Mínimo de ${PASSWORD_RULES.minLength} caracteres.`}
        {...form.field('novaSenha')}
      />
      <SettingsField
        label="Confirmar nova senha"
        type="password"
        autoComplete="new-password"
        maxLength={PASSWORD_RULES.maxLength}
        {...form.field('confirmarSenha')}
      />
    </AccountSection>
  );
}

/**
 * Desativar a própria conta (só aluno). Pede a senha atual e uma confirmação.
 * Se der certo, o AuthContext encerra a sessão e o ProtectedRoute leva ao Login com o aviso.
 * Administrador não desativa a própria conta: vê só uma explicação.
 */
function DeactivateSection({ isAdmin }) {
  const { deactivateAccount } = useAuth();
  const titleId = useId();
  const inputRef = useRef(null);
  const [senhaAtual, setSenhaAtual] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [formError, setFormError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [focusTick, setFocusTick] = useState(0);

  // Depois que a janela fecha (ela devolve o foco ao botão), leva o foco ao campo com erro.
  useEffect(() => {
    if (focusTick > 0) inputRef.current?.focus();
  }, [focusTick]);

  if (isAdmin) {
    return (
      <section className="account__card" aria-labelledby={titleId}>
        <h3 id={titleId} className="account__card-title">
          Desativar conta
        </h3>
        <p className="account__card-text account__card-text--flush">
          Administradores não podem desativar a própria conta. Se precisar se afastar, peça ao administrador principal para
          desativar a sua conta em Administração &gt; Administradores.
        </p>
      </section>
    );
  }

  function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    if (!senhaAtual) {
      setFieldError('Informe a senha atual.');
      inputRef.current?.focus();
      return;
    }
    setFieldError('');
    setConfirming(true);
  }

  async function confirm() {
    try {
      await deactivateAccount({ senhaAtual });
      // Deu certo: a sessão acabou e esta tela sai junto (ProtectedRoute).
    } catch (error) {
      const { message, fieldErrors } = parseAccountError(error);
      setConfirming(false); // o erro aparece no formulário, não dentro da janela
      if (fieldErrors.senhaAtual) {
        setFieldError(fieldErrors.senhaAtual);
        setFocusTick((n) => n + 1);
      } else {
        setFormError(message);
      }
    }
  }

  return (
    <section className="account__card account__card--danger" aria-labelledby={titleId}>
      <h3 id={titleId} className="account__card-title">
        Desativar conta
      </h3>
      <p className="account__card-text">
        Enquanto a conta estiver desativada, você não aparece nas pesquisas, as suas postagens somem do feed e dos itens
        salvos de outras pessoas, e a sua foto deixa de ser exibida. Seus seguidores, curtidas e itens salvos ficam
        guardados. Para voltar, entre com seu e-mail e senha e escolha &quot;Reativar conta&quot;.
      </p>

      <form className="account__form" onSubmit={handleSubmit} noValidate>
        <SettingsField
          ref={inputRef}
          label="Senha atual"
          name="senhaAtual"
          type="password"
          autoComplete="current-password"
          maxLength={PASSWORD_RULES.maxLength}
          value={senhaAtual}
          error={fieldError}
          required
          onChange={(event) => {
            setSenhaAtual(event.target.value);
            setFieldError('');
            setFormError('');
          }}
        />

        {formError && (
          <p className="settings-notice settings-notice--error" role="alert">
            {formError}
          </p>
        )}

        <div>
          <button type="submit" className="settings-btn settings-btn--danger">
            Desativar conta
          </button>
        </div>
      </form>

      {confirming && (
        <ConfirmDialog
          title="Desativar sua conta?"
          confirmLabel="Desativar conta"
          busyLabel="Desativando..."
          onConfirm={confirm}
          onClose={() => setConfirming(false)}
        >
          Você será desconectado agora e a sua conta ficará desativada. Para voltar, entre com seu e-mail e senha e escolha
          &quot;Reativar conta&quot;.
        </ConfirmDialog>
      )}
    </section>
  );
}

/** Configurações > Conta e segurança (todos os usuários, sobre a própria conta). */
export default function AccountSettings() {
  const { user, refreshSession } = useAuth();
  if (!user) return null;

  return (
    <SettingsPage title="Conta e segurança">
      <div className="account">
        <UsernameSection user={user} refreshSession={refreshSession} />
        <EmailSection user={user} refreshSession={refreshSession} />
        <PasswordSection />
        <DeactivateSection isAdmin={user.tipo_usuario === 'ADM'} />
      </div>
    </SettingsPage>
  );
}
