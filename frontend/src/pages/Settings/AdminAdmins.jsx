import { useEffect, useRef, useState } from 'react';
import Avatar from '../../components/Avatar/Avatar.jsx';
import ConfirmDialog from '../../components/PostDialogs/ConfirmDialog.jsx';
import ProfileLink from '../../components/ProfileLink/ProfileLink.jsx';
import { FIELD_LIMITS, MIN_BIRTH_DATE, PASSWORD_RULES } from '../../config/validation.js';
import { useAuth } from '../../contexts/AuthContext.jsx';
import {
  createAdministrator,
  deactivateAdministrator,
  listAdministrators,
  parseAdministratorError,
  reactivateAdministrator,
} from '../../services/administratorService.js';
import { validateAdminField, validateAdminForm } from '../../utils/adminValidators.js';
import { formatCpf, onlyDigits, todayISO } from '../../utils/formatters.js';
import SettingsField from './SettingsField.jsx';
import SettingsPage from './SettingsPage.jsx';
import './Admins.css';

// Os nomes dos campos seguem as colunas de USUARIO (como no cadastro de aluno).
// tipo_usuario NÃO existe aqui: o servidor define ADM.
const INITIAL_VALUES = {
  nome: '',
  sobrenome: '',
  username: '',
  cpf: '',
  data_nascimento: '',
  email: '',
  senha: '',
  confirmarSenha: '',
};

// Ordem dos campos na tela (foco no primeiro campo com erro vindo do servidor).
const FIELD_ORDER = Object.keys(INITIAL_VALUES);

// Erros em que a lista na tela ficou desatualizada: fecha a janela, avisa e recarrega.
const STALE_CODES = new Set(['PRIMARY_ADMIN_REQUIRED', 'PRIMARY_ADMIN_PROTECTED', 'ADMIN_NOT_FOUND']);

const fullName = (person) => `${person.nome} ${person.sobrenome}`;

/**
 * Administração > Administradores (só administradores; o servidor também confere).
 * Duas visões na mesma página: a lista e o formulário de cadastro.
 * Só o administrador principal (`podeGerenciarStatus`) vê os botões Desativar/Reativar; o servidor confere.
 */
export default function AdminAdmins() {
  const { user } = useAuth();

  const [view, setView] = useState('list'); // 'list' | 'form'
  const [load, setLoad] = useState({ status: 'loading' }); // loading | ready | error
  const [reloadKey, setReloadKey] = useState(0);
  const [banner, setBanner] = useState(null); // { type: 'success' | 'error', message }
  const [deactivating, setDeactivating] = useState(null); // administrador com a confirmação aberta
  const bannerRef = useRef(null);

  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const formRef = useRef(null);
  const addButtonRef = useRef(null);
  const pendingFocus = useRef(null); // campo que deve receber o foco quando o formulário reabilitar
  const focusAddButton = useRef(false); // devolve o foco ao botão ao voltar do formulário

  useEffect(() => {
    let cancelled = false;

    listAdministrators()
      .then((data) => {
        if (!cancelled) {
          setLoad({ status: 'ready', admins: data.administradores, canManage: Boolean(data.podeGerenciarStatus) });
        }
      })
      .catch((error) => {
        if (!cancelled) setLoad({ status: 'error', message: parseAdministratorError(error).message });
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  // Foco: ao abrir o formulário vai para o primeiro campo; ao voltar para a lista, para o botão.
  useEffect(() => {
    if (view === 'form') {
      formRef.current?.elements.nome?.focus();
    } else if (focusAddButton.current) {
      focusAddButton.current = false;
      addButtonRef.current?.focus();
    }
  }, [view]);

  // Enquanto envia, os campos ficam desabilitados e não aceitam foco;
  // por isso o foco do erro do servidor só acontece depois que saving volta a false.
  useEffect(() => {
    if (saving || !pendingFocus.current) return;
    const name = pendingFocus.current;
    pendingFocus.current = null;
    formRef.current?.elements[name]?.focus();
  }, [saving]);

  // Depois de uma ação o aviso recebe o foco (o botão que a abriu mudou de lugar ou de texto).
  useEffect(() => {
    if (banner) bannerRef.current?.focus();
  }, [banner]);

  function reloadList() {
    setLoad((previous) => (previous.status === 'ready' ? previous : { status: 'loading' }));
    setReloadKey((key) => key + 1);
  }

  // Lista desatualizada (outro administrador agiu antes, ou você deixou de ser o principal).
  function handleStale(message) {
    setDeactivating(null);
    setBanner({ type: 'error', message });
    reloadList();
  }

  async function confirmDeactivate() {
    const admin = deactivating;
    try {
      await deactivateAdministrator(admin.id);
    } catch (error) {
      const { code, message } = parseAdministratorError(error);
      if (STALE_CODES.has(code)) {
        handleStale(message);
        return;
      }
      throw error; // rede/servidor: a janela mostra a mensagem e continua aberta
    }
    setDeactivating(null);
    setBanner({
      type: 'success',
      message: `${fullName(admin)} (@${admin.username}) foi desativado(a) e já não consegue acessar o Nexus.`,
    });
    reloadList();
  }

  async function reactivate(admin) {
    setBanner(null);
    try {
      await reactivateAdministrator(admin.id);
    } catch (error) {
      const { code, message } = parseAdministratorError(error);
      setBanner({ type: 'error', message });
      if (STALE_CODES.has(code)) reloadList();
      return;
    }
    setBanner({ type: 'success', message: `${fullName(admin)} (@${admin.username}) foi reativado(a).` });
    reloadList();
  }

  function openForm() {
    setBanner(null);
    setValues(INITIAL_VALUES);
    setErrors({});
    setFormError('');
    setView('form');
  }

  function closeForm() {
    focusAddButton.current = true;
    setView('list');
  }

  function handleChange(event) {
    const { name, value } = event.target;
    // CPF ganha máscara; nome de usuário é sempre minúsculo e sem espaços (como no cadastro de aluno).
    let nextValue = value;
    if (name === 'cpf') nextValue = formatCpf(value);
    if (name === 'username') nextValue = value.toLowerCase().replace(/\s/g, '');

    setValues((previous) => ({ ...previous, [name]: nextValue }));
    if (errors[name]) setErrors((previous) => ({ ...previous, [name]: '' }));
  }

  // Valida ao sair do campo (sem reclamar de campos que só foram atravessados com Tab).
  function handleBlur(event) {
    const { name } = event.target;
    // Um erro já exibido (inclusive o vindo do servidor) só some quando a pessoa edita o campo;
    // limpar no blur faria o layout pular e o clique no botão se perderia.
    if (errors[name] || !values[name]) return;

    const next = { [name]: validateAdminField(name, values) };
    if (name === 'senha' && values.confirmarSenha) {
      next.confirmarSenha = validateAdminField('confirmarSenha', values);
    }
    setErrors((previous) => ({ ...previous, ...next }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const nextErrors = validateAdminForm(values);
    setErrors(nextErrors);

    const firstInvalid = FIELD_ORDER.find((name) => nextErrors[name]);
    if (firstInvalid) {
      formRef.current?.elements[firstInvalid]?.focus();
      return;
    }

    setSaving(true);
    try {
      const { administrador } = await createAdministrator({
        nome: values.nome.trim(),
        sobrenome: values.sobrenome.trim(),
        username: values.username.trim().toLowerCase(),
        cpf: onlyDigits(values.cpf), // o servidor recebe só os 11 dígitos
        data_nascimento: values.data_nascimento,
        email: values.email.trim(),
        senha: values.senha,
      });

      setBanner({
        type: 'success',
        message: `Administrador @${administrador.username} cadastrado. A pessoa já pode entrar com o e-mail e a senha que você definiu.`,
      });
      setValues(INITIAL_VALUES); // não deixa senha nem CPF na memória da tela
      setLoad({ status: 'loading' });
      setReloadKey((key) => key + 1);
      closeForm();
    } catch (error) {
      const { message, fieldErrors } = parseAdministratorError(error);
      setFormError(message);
      setErrors((previous) => ({ ...previous, ...fieldErrors }));
      pendingFocus.current = FIELD_ORDER.find((name) => fieldErrors[name]) ?? null;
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

  return (
    <SettingsPage title="Administradores">
      {view === 'list' && (
        <>
          <p className="admins__intro">
            Administradores gerenciam a regra da comunidade, os alunos e as postagens. Cadastre apenas pessoas de
            confiança.
          </p>

          {banner && (
            <div
              ref={bannerRef}
              tabIndex={-1}
              className={`settings-notice settings-notice--${banner.type} admins__banner`}
              role={banner.type === 'error' ? 'alert' : 'status'}
            >
              {banner.message}
            </div>
          )}

          <button ref={addButtonRef} type="button" className="settings-btn settings-btn--primary" onClick={openForm}>
            Cadastrar administrador
          </button>

          {load.status === 'loading' && (
            <p className="admins__status" role="status">
              Carregando…
            </p>
          )}

          {load.status === 'error' && (
            <div className="settings-notice settings-notice--error admins__error" role="alert">
              {load.message}
              <div className="settings-notice__action">
                <button
                  type="button"
                  className="settings-btn settings-btn--secondary"
                  onClick={() => {
                    setLoad({ status: 'loading' });
                    setReloadKey((key) => key + 1);
                  }}
                >
                  Tentar novamente
                </button>
              </div>
            </div>
          )}

          {load.status === 'ready' && (
            <section aria-labelledby="admins-list-title" className="admins__list-section">
              <h3 id="admins-list-title" className="admins__list-title">
                {load.admins.length === 1 ? '1 administrador' : `${load.admins.length} administradores`}
              </h3>
              <ul className="admins__list">
                {load.admins.map((admin) => (
                  <li key={admin.id} className="admins__item">
                    <ProfileLink user={admin} decorative className="profile-link--avatar">
                      {/* Conta desativada: ícone padrão no lugar da foto, como para os outros usuários */}
                      <Avatar user={admin.desativada ? { ...admin, imagem: null } : admin} size={44} />
                    </ProfileLink>
                    <div className="admins__info">
                      <p className="admins__name">
                        <ProfileLink user={admin}>
                          {admin.nome} {admin.sobrenome}
                        </ProfileLink>
                        {admin.id === user?.id && <span className="admins__you">Você</span>}
                        {admin.principal && <span className="admins__badge admins__badge--main">Principal</span>}
                        {admin.desativada && <span className="admins__badge admins__badge--off">Desativada</span>}
                      </p>
                      <p className="admins__meta">@{admin.username}</p>
                      <p className="admins__meta">{admin.email}</p>
                    </div>
                    {load.canManage && !admin.principal && (
                      admin.desativada ? (
                        <button
                          type="button"
                          className="settings-btn settings-btn--primary"
                          onClick={() => reactivate(admin)}
                          aria-label={`Reativar ${fullName(admin)}`}
                        >
                          Reativar
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="settings-btn settings-btn--secondary admins__danger"
                          onClick={() => setDeactivating(admin)}
                          aria-label={`Desativar ${fullName(admin)}`}
                        >
                          Desativar
                        </button>
                      )
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {deactivating && (
            <ConfirmDialog
              title={`Desativar @${deactivating.username}?`}
              confirmLabel="Desativar administrador"
              busyLabel="Desativando..."
              onConfirm={confirmDeactivate}
              onClose={() => setDeactivating(null)}
            >
              {fullName(deactivating)} perde o acesso imediatamente, mesmo com a plataforma aberta, e não consegue reativar sua própria conta. Somente você, como administrador principal, pode reativar. Os avisos que publicou continuam disponíveis no Mural.
            </ConfirmDialog>
          )}
        </>
      )}

      {view === 'form' && (
        <form ref={formRef} className="admins__form" onSubmit={handleSubmit} noValidate>
          <h3 className="admins__form-title">Novo administrador</h3>

          <p className="settings-notice">
            A pessoa entrará com o e-mail e a senha que você definir aqui, então combine a senha por um canal seguro.
            O CPF é guardado de forma protegida e não poderá ser consultado depois.
          </p>

          <div className="admins__row">
            <SettingsField label="Nome" autoComplete="off" maxLength={FIELD_LIMITS.nome} {...field('nome')} />
            <SettingsField
              label="Sobrenome"
              autoComplete="off"
              maxLength={FIELD_LIMITS.sobrenome}
              {...field('sobrenome')}
            />
          </div>

          <SettingsField
            label="Nome de usuário"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={FIELD_LIMITS.username}
            hint="De 3 a 30 caracteres: letras minúsculas, números, ponto, underline ou hífen."
            {...field('username')}
          />

          <div className="admins__row">
            <SettingsField
              label="CPF"
              inputMode="numeric"
              autoComplete="off"
              placeholder="000.000.000-00"
              maxLength={14}
              {...field('cpf')}
            />
            <SettingsField
              label="Data de nascimento"
              type="date"
              autoComplete="off"
              min={MIN_BIRTH_DATE}
              max={todayISO()}
              {...field('data_nascimento')}
            />
          </div>

          <SettingsField
            label="E-mail"
            type="email"
            autoComplete="off"
            maxLength={FIELD_LIMITS.email}
            {...field('email')}
          />

          <div className="admins__row">
            <SettingsField
              label="Senha"
              type="password"
              autoComplete="new-password"
              maxLength={PASSWORD_RULES.maxLength}
              hint={`Mínimo de ${PASSWORD_RULES.minLength} caracteres.`}
              {...field('senha')}
            />
            <SettingsField
              label="Confirmar senha"
              type="password"
              autoComplete="new-password"
              maxLength={PASSWORD_RULES.maxLength}
              {...field('confirmarSenha')}
            />
          </div>

          {formError && (
            <p className="settings-notice settings-notice--error" role="alert">
              {formError}
            </p>
          )}

          <div className="admins__actions">
            <button type="submit" className="settings-btn settings-btn--primary" disabled={saving}>
              {saving ? 'Cadastrando…' : 'Cadastrar administrador'}
            </button>
            <button type="button" className="settings-btn settings-btn--secondary" onClick={closeForm} disabled={saving}>
              Cancelar
            </button>
          </div>
        </form>
      )}
    </SettingsPage>
  );
}
