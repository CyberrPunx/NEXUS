import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import AuthLayout from '../../components/AuthLayout/AuthLayout.jsx';
import AvatarPicker from '../../components/AvatarPicker/AvatarPicker.jsx';
import Button from '../../components/Button/Button.jsx';
import Input from '../../components/Input/Input.jsx';
import { IMAGE_RULES, MIN_BIRTH_DATE, PASSWORD_RULES, FIELD_LIMITS } from '../../config/validation.js';
import { ROUTES } from '../../config/routes.js';
import { parseRegisterError, registerStudent } from '../../services/studentService.js';
import { formatCpf, onlyDigits, todayISO } from '../../utils/formatters.js';
import { validateField, validateForm, validateImage } from '../../utils/validators.js';
import './CreateAccount.css';

// Os nomes dos campos seguem as colunas de USUARIO.
// tipo_usuario NÃO existe aqui: esta tela só cria ALUNO (o backend define).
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

// Ordem dos campos na tela (a foto vem primeiro).
// Usada para focar o primeiro campo com erro vindo do backend.
const FIELD_ORDER = ['imagem', ...Object.keys(INITIAL_VALUES)];

const maxImageMb = IMAGE_RULES.maxSizeBytes / (1024 * 1024);

export default function CreateAccount() {
  const navigate = useNavigate();
  const formRef = useRef(null);
  // Campo que deve receber o foco assim que o formulário voltar a ficar habilitado.
  const pendingFocus = useRef(null);

  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [image, setImage] = useState(null); // File | null
  const [imageError, setImageError] = useState('');
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  // Enquanto envia, os campos ficam desabilitados e não aceitam foco.
  // Por isso o foco do erro do backend só acontece depois que loading volta a false.
  useEffect(() => {
    if (loading || !pendingFocus.current) return;

    const name = pendingFocus.current;
    pendingFocus.current = null;

    // A foto é um botão dentro do AvatarPicker; os demais campos têm o atributo name.
    const target =
      name === 'imagem'
        ? formRef.current?.querySelector('.avatar-picker__button')
        : formRef.current?.elements[name];
    target?.focus();
  }, [loading]);

  function handleChange(event) {
    const { name, value } = event.target;
    // CPF ganha máscara; nome de usuário é sempre minúsculo e sem espaços.
    let nextValue = value;
    if (name === 'cpf') nextValue = formatCpf(value);
    if (name === 'username') nextValue = value.toLowerCase().replace(/\s/g, '');

    setValues((prev) => ({ ...prev, [name]: nextValue }));
    // Some o erro do campo assim que o usuário volta a digitar.
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  }

  // Valida ao sair do campo (sem reclamar de campos que o usuário só atravessou com Tab).
  function handleBlur(event) {
    const { name } = event.target;
    if (!values[name] && !errors[name]) return;

    const next = { [name]: validateField(name, values) };
    // Se mudou a senha e já há confirmação, revalida a confirmação também.
    if (name === 'senha' && values.confirmarSenha) {
      next.confirmarSenha = validateField('confirmarSenha', values);
    }
    setErrors((prev) => ({ ...prev, ...next }));
  }

  function handleImageSelect(file) {
    const message = validateImage(file);
    setImageError(message);
    // Imagem inválida não substitui a anterior nem a padrão.
    if (!message) setImage(file);
  }

  function handleImageRemove() {
    setImage(null);
    setImageError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    setImageError('');

    const nextErrors = validateForm(values);
    setErrors(nextErrors);

    // Foca o primeiro campo inválido (acessibilidade).
    const firstInvalid = Object.keys(nextErrors).find((name) => nextErrors[name]);
    if (firstInvalid) {
      formRef.current?.elements[firstInvalid]?.focus();
      return;
    }

    setLoading(true);
    try {
      await registerStudent({
        nome: values.nome.trim(),
        sobrenome: values.sobrenome.trim(),
        username: values.username.trim().toLowerCase(),
        cpf: onlyDigits(values.cpf), // o backend recebe só os 11 dígitos
        data_nascimento: values.data_nascimento,
        email: values.email.trim(),
        senha: values.senha,
        imagem: image, // null = sem foto (cadastro continua válido)
      });

      // Sucesso: volta ao login com aviso de conta criada.
      navigate(ROUTES.login, { replace: true, state: { accountCreated: true } });
    } catch (err) {
      const { message, fieldErrors } = parseRegisterError(err);
      setFormError(message);

      // A chave "imagem" é exibida pelo AvatarPicker; as demais, pelos campos do formulário.
      const { imagem: serverImageError, ...serverFieldErrors } = fieldErrors;
      if (serverImageError) setImageError(serverImageError);
      setErrors((prev) => ({ ...prev, ...serverFieldErrors }));

      // Foco no primeiro campo com erro (na ordem da tela), assim que o form for reabilitado.
      pendingFocus.current = FIELD_ORDER.find((name) => fieldErrors[name]) ?? null;
    } finally {
      setLoading(false);
    }
  }

  // Props comuns a todos os campos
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

  return (
    <AuthLayout title="Criar conta" wide logoLinksToLogin>
      {/* noValidate: usamos nossas mensagens (em português e acessíveis)
          em vez dos balões do navegador. */}
      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <AvatarPicker
          file={image}
          onSelect={handleImageSelect}
          onRemove={handleImageRemove}
          error={imageError}
          hint={`JPG, PNG ou WebP, até ${maxImageMb} MB.`}
          acceptedTypes={IMAGE_RULES.acceptedTypes}
          disabled={loading}
        />

        <div className="create-account__row">
          <Input
            label="Nome"
            autoComplete="given-name"
            maxLength={FIELD_LIMITS.nome}
            {...field('nome')}
          />
          <Input
            label="Sobrenome"
            autoComplete="family-name"
            maxLength={FIELD_LIMITS.sobrenome}
            {...field('sobrenome')}
          />
        </div>

        <Input
          label="Nome de usuário"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={FIELD_LIMITS.username}
          hint="De 3 a 30 caracteres: letras minúsculas, números, ponto, underline ou hífen."
          {...field('username')}
        />

        <div className="create-account__row">
          <Input
            label="CPF"
            inputMode="numeric"
            autoComplete="off"
            placeholder="000.000.000-00"
            maxLength={14}
            {...field('cpf')}
          />
          <Input
            label="Data de nascimento"
            type="date"
            autoComplete="bday"
            min={MIN_BIRTH_DATE}
            max={todayISO()}
            {...field('data_nascimento')}
          />
        </div>

        <Input
          label="E-mail"
          type="email"
          autoComplete="email"
          maxLength={FIELD_LIMITS.email}
          {...field('email')}
        />

        <div className="create-account__row">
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
        </div>

        {/* role="alert": leitores de tela anunciam o erro geral */}
        {formError && (
          <p className="auth-alert" role="alert">
            {formError}
          </p>
        )}

        <Button type="submit" fullWidth loading={loading}>
          {loading ? 'Criando conta...' : 'Criar conta'}
        </Button>
      </form>

      <p className="auth-link-row">
        Já tem uma conta? <Link to={ROUTES.login}>Entrar</Link>
      </p>
    </AuthLayout>
  );
}