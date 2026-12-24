import { ImagePlus, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext.jsx';
import { createPost, parsePostError } from '../../services/postService.js';
import Avatar from '../Avatar/Avatar.jsx';
import Modal from '../Modal/Modal.jsx';
import './ComposerModal.css';

// Mesmos limites do servidor (postagem.titulo VARCHAR(200), postagem.conteudo VARCHAR(800)).
// O servidor é quem realmente impõe; aqui é só para avisar a pessoa antes de enviar.
const TITLE_MAX = 200;
const CONTENT_MAX = 800;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Janela "Nova postagem": título (opcional), texto e imagem (opcional).
 * Regra: precisa de TEXTO ou IMAGEM; o título sozinho não publica.
 *
 * - onPublished(postagem): chamado quando o servidor aceitou (o feed põe a postagem no topo).
 * O texto digitado é descartado ao fechar a janela (com aviso, se já havia algo escrito).
 */
export default function ComposerModal({ open, onClose, onPublished }) {
  if (!open) return null;
  return <ComposerForm onClose={onClose} onPublished={onPublished} />;
}

// Componente separado: o estado (texto, imagem) nasce vazio a cada abertura.
function ComposerForm({ onClose, onPublished }) {
  const { user } = useAuth();
  const titleId = useId();
  const textId = useId();
  const hintId = useId();
  const imageHintId = useId();
  const fileRef = useRef(null);

  const [title, setTitle] = useState('');
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [errors, setErrors] = useState({}); // { titulo, conteudo, imagem, form }
  const [submitting, setSubmitting] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);

  // Pré-visualização da imagem escolhida (libera a memória quando troca ou fecha).
  useEffect(() => {
    if (!file) {
      setPreviewUrl('');
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const hasText = text.trim().length > 0;
  const hasTitle = title.trim().length > 0;
  const canPublish = (hasText || Boolean(file)) && !submitting;
  const titleOnly = hasTitle && !hasText && !file;
  const dirty = hasTitle || hasText || Boolean(file);

  function handleClose() {
    if (submitting) return; // não fecha no meio do envio
    if (dirty) {
      setConfirmingDiscard(true);
      return;
    }
    onClose();
  }

  function clearError(name) {
    setErrors((current) => (current[name] || current.form ? { ...current, [name]: undefined, form: undefined } : current));
  }

  function handleFile(event) {
    const chosen = event.target.files?.[0];
    event.target.value = ''; // permite escolher o mesmo arquivo de novo depois de remover
    if (!chosen) return;

    if (!ALLOWED_TYPES.includes(chosen.type)) {
      setErrors((current) => ({ ...current, imagem: 'Formato de imagem inválido. Use JPG, PNG ou WebP.', form: undefined }));
      return;
    }
    if (chosen.size > MAX_IMAGE_BYTES) {
      setErrors((current) => ({ ...current, imagem: `A imagem é muito grande. O tamanho máximo é ${MAX_IMAGE_BYTES / (1024 * 1024)} MB.`, form: undefined }));
      return;
    }
    setErrors((current) => ({ ...current, imagem: undefined, conteudo: undefined, form: undefined }));
    setFile(chosen);
  }

  function removeImage() {
    setFile(null);
    setErrors((current) => ({ ...current, imagem: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!canPublish) return;

    setSubmitting(true);
    setErrors({});
    try {
      const { postagem } = await createPost({ titulo: title.trim(), conteudo: text.trim(), imagem: file });
      onPublished?.(postagem);
      onClose();
    } catch (err) {
      const { message, fieldErrors } = parsePostError(err);
      const hasFieldErrors = Object.keys(fieldErrors).length > 0;
      setErrors({ ...fieldErrors, form: hasFieldErrors ? undefined : message });
      setSubmitting(false);
    }
  }

  const footer = confirmingDiscard ? (
    <div className="composer__discard" role="alert">
      <p className="composer__hint">Descartar esta postagem? O que você escreveu será perdido.</p>
      <div className="composer__discard-actions">
        <button type="button" className="composer__secondary" autoFocus onClick={() => setConfirmingDiscard(false)}>
          Continuar editando
        </button>
        <button type="button" className="composer__danger" onClick={onClose}>
          Descartar
        </button>
      </div>
    </div>
  ) : (
    <>
      {errors.form && (
        <p className="composer__error" role="alert">
          {errors.form}
        </p>
      )}
      {titleOnly && !errors.conteudo && (
        <p id={hintId} className="composer__hint">
          Para publicar, escreva um texto ou adicione uma imagem.
        </p>
      )}
      <button type="submit" form="composer-form" className="composer__submit" disabled={!canPublish} aria-describedby={titleOnly ? hintId : undefined}>
        {submitting ? 'Publicando...' : 'Publicar'}
      </button>
    </>
  );

  return (
    <Modal title="Nova postagem" onClose={handleClose} size="wide" footer={footer}>
      <form id="composer-form" className="composer" onSubmit={handleSubmit} noValidate>
        <Avatar user={user} size={44} />

        <div className="composer__field">
          <label htmlFor={titleId} className="sr-only">
            Título da postagem (opcional)
          </label>
          <input
            id={titleId}
            className="composer__title"
            type="text"
            placeholder="Título (opcional)"
            maxLength={TITLE_MAX}
            value={title}
            disabled={submitting}
            aria-invalid={errors.titulo ? 'true' : undefined}
            onChange={(event) => {
              setTitle(event.target.value);
              clearError('titulo');
            }}
          />
          {errors.titulo && (
            <p className="composer__error" role="alert">
              {errors.titulo}
            </p>
          )}

          <label htmlFor={textId} className="sr-only">
            Texto da postagem
          </label>
          <textarea
            id={textId}
            className="composer__textarea"
            placeholder="O que temos para hoje?"
            rows={5}
            maxLength={CONTENT_MAX}
            value={text}
            disabled={submitting}
            aria-invalid={errors.conteudo ? 'true' : undefined}
            onChange={(event) => {
              setText(event.target.value);
              clearError('conteudo');
            }}
          />
          {errors.conteudo && (
            <p className="composer__error" role="alert">
              {errors.conteudo}
            </p>
          )}

          {previewUrl && (
            <div className="composer__preview">
              <img src={previewUrl} alt="Pré-visualização da imagem escolhida" />
              <button type="button" className="composer__remove" aria-label="Remover imagem" onClick={removeImage} disabled={submitting}>
                <X aria-hidden="true" focusable="false" size={18} />
              </button>
            </div>
          )}
          {errors.imagem && (
            <p className="composer__error" role="alert">
              {errors.imagem}
            </p>
          )}

          <p id={imageHintId} className="composer__image-hint">
            JPG, PNG ou WebP, até {MAX_IMAGE_BYTES / (1024 * 1024)} MB.
          </p>

          <div className="composer__toolbar">
            <input
              ref={fileRef}
              type="file"
              className="sr-only"
              accept={ALLOWED_TYPES.join(',')}
              tabIndex={-1}
              aria-hidden="true"
              onChange={handleFile}
            />
            <button
              type="button"
              className="composer__tool"
              aria-label={file ? 'Trocar imagem' : 'Adicionar imagem'}
              aria-describedby={imageHintId}
              title={file ? 'Trocar imagem' : 'Adicionar imagem'}
              onClick={() => fileRef.current?.click()}
              disabled={submitting}
            >
              <ImagePlus aria-hidden="true" focusable="false" size={22} />
            </button>
            <p className="composer__counter" aria-hidden="true">
              {text.length}/{CONTENT_MAX}
            </p>
          </div>
        </div>
      </form>
    </Modal>
  );
}
