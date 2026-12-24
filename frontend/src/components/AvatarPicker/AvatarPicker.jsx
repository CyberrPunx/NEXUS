import { useEffect, useId, useRef, useState } from 'react';
import { FaUserCircle } from 'react-icons/fa';
import './AvatarPicker.css';

/**
 * Seletor de foto de perfil (controlado pela página).
 *
 * - file: File escolhido, ou null. O ícone de perfil mostrado sem foto NUNCA é
 *   tratado como arquivo enviado: sem `file`, nada é enviado ao backend.
 * - onSelect(file): chamado quando o usuário escolhe um arquivo
 *   (a página valida tipo/tamanho).
 * - onRemove(): volta para o ícone de perfil.
 *
 * Reutilizável depois na edição de perfil.
 */
export default function AvatarPicker({
    file,
    onSelect,
    onRemove,
    error,
    hint,
    acceptedTypes,
    disabled = false,
}) {
    const inputRef = useRef(null);
    const messageId = useId();
    const [previewUrl, setPreviewUrl] = useState(null);

    // Cria a URL de pré-visualização e libera a memória ao trocar/desmontar.
    useEffect(() => {
        if (!file) {
            setPreviewUrl(null);
            return undefined;
        }
        const url = URL.createObjectURL(file);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    function handleChange(event) {
        const selected = event.target.files?.[0];
        if (selected) onSelect(selected);
        // Permite escolher o mesmo arquivo novamente depois de remover.
        event.target.value = '';
    }

    return (
        <div className="avatar-picker">
            <div className="avatar-picker__frame">
                <button
                    type="button"
                    className="avatar-picker__button"
                    onClick={() => inputRef.current?.click()}
                    disabled={disabled}
                    aria-label={file ? 'Alterar foto de perfil' : 'Escolher foto de perfil'}
                    aria-describedby={messageId}
                >
                    {previewUrl ? (
                        <img
                            className="avatar-picker__img"
                            src={previewUrl}
                            alt="Pré-visualização da foto de perfil escolhida"
                        />
                    ) : (
                        // Sem foto escolhida: ícone de perfil (decorativo; o botão já tem o aria-label).
                        <FaUserCircle className="avatar-picker__icon" aria-hidden="true" focusable="false" />
                    )}
                </button>

                {/* Indicador sempre visível (também funciona em telas de toque) */}
                <span className="avatar-picker__badge" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                        <circle cx="12" cy="13" r="4" />
                    </svg>
                </span>

                <input
                    ref={inputRef}
                    type="file"
                    name="imagem"
                    accept={acceptedTypes?.join(',')}
                    onChange={handleChange}
                    hidden
                />
            </div>

            <p className="avatar-picker__label">Foto de perfil (opcional)</p>

            <div id={messageId}>
                {hint && <p className="avatar-picker__hint">{hint}</p>}
                {error && (
                    <p className="avatar-picker__error" role="alert">
                        {error}
                    </p>
                )}
            </div>

            {file && (
                <button
                    type="button"
                    className="avatar-picker__remove"
                    onClick={onRemove}
                    disabled={disabled}
                >
                    Remover foto
                </button>
            )}
        </div>
    );
}