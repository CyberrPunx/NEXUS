import { useId } from 'react';
import './Input.css';

/**
 * Campo de formulário acessível.
 * - label: sempre existe; fica oculta (sr-only) a menos que showLabel = true.
 * - error: mensagem de erro (liga aria-invalid + aria-describedby).
 * - hint: texto de ajuda abaixo do campo.
 * - className: aplicada no contêiner do campo.
 */
export default function Input({
  label,
  id,
  error,
  hint,
  showLabel = false,
  className = '',
  ...props
}) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;

  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`field ${className}`.trim()}>
      <label className={showLabel ? 'field__label' : 'sr-only'} htmlFor={inputId}>
        {label}
      </label>

      <input
        id={inputId}
        className={`input${error ? ' input--error' : ''}`}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        {...props}
      />

      {hint && (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="field__error">
          {error}
        </p>
      )}
    </div>
  );
}