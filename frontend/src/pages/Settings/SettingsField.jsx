import { useId } from 'react';
import './SettingsField.css';

/**
 * Campo de formulário das Configurações: rótulo, campo, dica e mensagem de erro,
 * já ligados para leitores de tela (label, aria-describedby, aria-invalid).
 * Os demais atributos (type, maxLength, autoComplete...) vão direto para o <input>.
 */
export default function SettingsField({ label, name, error, hint, required = false, ...inputProps }) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ');

  return (
    <div className="settings-field">
      <label className="settings-field__label" htmlFor={id}>
        {label}
        {required && <span aria-hidden="true"> *</span>}
      </label>

      <input
        id={id}
        name={name}
        className="settings-field__input"
        aria-required={required || undefined}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy || undefined}
        {...inputProps}
      />

      {hint && (
        <p id={hintId} className="settings-field__hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="settings-field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
