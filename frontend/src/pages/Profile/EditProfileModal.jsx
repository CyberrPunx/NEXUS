import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import Avatar from '../../components/Avatar/Avatar.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import { parseProfileError, removePhoto, updateProfile, uploadPhoto } from '../../services/profileService.js';

// Mesmos limites do servidor (o servidor é quem realmente impõe; aqui é só para avisar antes de enviar).
const LIMITS = { nome: 150, sobrenome: 200, sobreMim: 2000, formacao: 1000, email: 250, telefone: 20, links: 5, linkTitulo: 100, linkUrl: 2048 };
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const TITLES = { all: 'Editar perfil', sobre: 'Editar sobre mim', formacao: 'Editar formação', contato: 'Editar contato' };

/**
 * Janela de edição do perfil. `scope` escolhe o que aparece:
 *  - 'all'      "Editar perfil": foto, nome, sobrenome, sobre mim, formação e contato
 *  - 'sobre' | 'formacao' | 'contato'   a caneta de cada seção
 * Só o que MUDOU é enviado (o servidor altera apenas o que vem no pedido; sem mudança nenhuma, a janela só fecha).
 * Ordem do salvar: dados do perfil primeiro; a foto depois (se escolhida). Se a foto falhar, os
 * dados já salvos continuam salvos e a janela fica aberta com o aviso.
 */
export default function EditProfileModal({ profile, scope, onClose, onSaved }) {
  const photoHintId = useId();
  const ids = { nome: useId(), sobrenome: useId(), sobre: useId(), formacao: useId(), email: useId(), telefone: useId() };
  const fileRef = useRef(null);
  const showBasic = scope === 'all';
  const showAbout = scope === 'all' || scope === 'sobre';
  const showEducation = scope === 'all' || scope === 'formacao';
  const showContact = scope === 'all' || scope === 'contato';

  const [nome, setNome] = useState(profile.nome);
  const [sobrenome, setSobrenome] = useState(profile.sobrenome);
  const [sobre, setSobre] = useState(profile.sobreMim ?? '');
  const [formacao, setFormacao] = useState(profile.formacao ?? '');
  const [email, setEmail] = useState(profile.contato.email ?? '');
  const [telefone, setTelefone] = useState(profile.contato.telefone ?? '');
  const [links, setLinks] = useState(() => profile.contato.links.map((l, i) => ({ key: `old-${i}`, titulo: l.titulo, url: l.url })));
  const nextKey = useRef(0);
  // O que a pessoa viu ao abrir (para enviar só o que mudou).
  const initial = useRef({
    nome: profile.nome,
    sobrenome: profile.sobrenome,
    sobre: (profile.sobreMim ?? '').trim(),
    formacao: (profile.formacao ?? '').trim(),
    email: (profile.contato.email ?? '').trim(),
    telefone: (profile.contato.telefone ?? '').trim(),
    links: profile.contato.links.map((l) => ({ titulo: l.titulo, url: l.url })),
  }).current;

  const [photo, setPhoto] = useState(null); // null | { type: 'file', file, previewUrl } | { type: 'remove' }
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Libera a memória da pré-visualização quando troca ou fecha.
  const previewRef = useRef('');
  useEffect(() => {
    previewRef.current = photo?.type === 'file' ? photo.previewUrl : '';
  }, [photo]);
  useEffect(() => () => previewRef.current && URL.revokeObjectURL(previewRef.current), []);

  function clearError(...names) {
    setErrors((current) => {
      const next = { ...current, form: undefined };
      for (const name of names) next[name] = undefined;
      return next;
    });
  }

  function chooseFile(event) {
    const file = event.target.files?.[0];
    event.target.value = ''; // permite escolher o mesmo arquivo de novo
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      setErrors((c) => ({ ...c, imagem: 'Formato de imagem inválido. Use JPG, PNG ou WebP.' }));
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setErrors((c) => ({ ...c, imagem: `A imagem é muito grande. O tamanho máximo é ${MAX_PHOTO_BYTES / (1024 * 1024)} MB.` }));
      return;
    }
    setErrors((c) => ({ ...c, imagem: undefined }));
    setPhoto({ type: 'file', file, previewUrl: URL.createObjectURL(file) });
  }

  function removeCurrentPhoto() {
    if (photo?.type === 'file') URL.revokeObjectURL(photo.previewUrl);
    setErrors((c) => ({ ...c, imagem: undefined }));
    // Se a foto escolhida ainda não foi enviada, "remover" só desfaz a escolha; senão remove a foto atual.
    setPhoto(photo?.type === 'file' && profile.imagem ? null : { type: 'remove' });
  }

  function setLink(key, field, value) {
    setLinks((current) => current.map((l) => (l.key === key ? { ...l, [field]: value } : l)));
    clearError();
  }

  function addLink() {
    if (links.length >= LIMITS.links) return;
    setLinks((current) => [...current, { key: `new-${nextKey.current++}`, titulo: '', url: '' }]);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    const body = {};
    const found = {};
    const sentRows = []; // posição do link enviado -> posição na tela (para colocar o erro no campo certo)
    const sentLinks = [];
    links.forEach((link, index) => {
      const hasTitle = link.titulo.trim() !== '';
      const hasUrl = link.url.trim() !== '';
      if (!hasTitle && !hasUrl) return; // linha deixada em branco: ignorada
      if (!hasTitle) found[`row.${index}.titulo`] = 'Informe o nome do link (ex.: LinkedIn).';
      if (!hasUrl) found[`row.${index}.url`] = 'Informe o endereço do link.';
      sentRows.push(index);
      sentLinks.push({ titulo: link.titulo, url: link.url });
    });

    // Só vai para o servidor o que MUDOU (menos dados trafegando e nada é regravado à toa).
    if (showBasic) {
      if (!nome.trim()) found.nome = 'Informe seu nome.';
      if (!sobrenome.trim()) found.sobrenome = 'Informe seu sobrenome.';
      if (nome.trim() !== initial.nome) body.nome = nome;
      if (sobrenome.trim() !== initial.sobrenome) body.sobrenome = sobrenome;
    }
    if (showAbout && sobre.trim() !== initial.sobre) body.sobreMim = sobre;
    if (showEducation && formacao.trim() !== initial.formacao) body.formacao = formacao;
    if (showContact) {
      const contato = {};
      if (email.trim() !== initial.email) contato.email = email;
      if (telefone.trim() !== initial.telefone) contato.telefone = telefone;
      const pairs = (list) => JSON.stringify(list.map((l) => [l.titulo.trim(), l.url.trim()]));
      if (pairs(sentLinks) !== pairs(initial.links)) contato.links = sentLinks;
      if (Object.keys(contato).length > 0) body.contato = contato;
    }

    if (Object.keys(found).length > 0) {
      setErrors(found);
      return;
    }

    if (Object.keys(body).length === 0 && !photo) {
      onClose(); // nada mudou: fecha sem pedir nada ao servidor
      return;
    }

    setSubmitting(true);
    setErrors({});

    if (Object.keys(body).length > 0) {
      try {
        await updateProfile(body);
      } catch (err) {
        const { message, fieldErrors } = parseProfileError(err);
        const mapped = {};
        for (const [name, text] of Object.entries(fieldErrors)) {
          const row = /^links\.(\d+)\.(titulo|url)$/.exec(name);
          if (row) mapped[`row.${sentRows[Number(row[1])] ?? Number(row[1])}.${row[2]}`] = text;
          else mapped[name] = text;
        }
        // Erros que têm um campo na tela aparecem sob o campo; os demais (sem conexão, "links", "contato"...) vão para o rodapé.
        const underField = Object.keys(mapped).some((name) => name.startsWith('row.') || ['nome', 'sobrenome', 'sobreMim', 'formacao', 'email', 'telefone'].includes(name));
        const formMessage = mapped.links ?? mapped.contato ?? mapped.perfil ?? (underField ? undefined : message);
        setErrors({ ...mapped, form: formMessage });
        setSubmitting(false);
        return;
      }
    }

    if (photo) {
      try {
        if (photo.type === 'remove') await removePhoto();
        else await uploadPhoto(photo.file);
      } catch (err) {
        const { message, fieldErrors } = parseProfileError(err);
        setErrors({ imagem: fieldErrors.imagem ?? message });
        setSubmitting(false);
        await onSaved?.(); // os dados já foram salvos: a página atrás da janela é atualizada
        return;
      }
    }

    await onSaved?.();
    onClose();
  }

  const shownPhotoUser = photo?.type === 'remove' ? { ...profile, imagem: null } : profile;
  const canRemovePhoto = photo?.type === 'file' || (photo?.type !== 'remove' && Boolean(profile.imagem));

  const footer = (
    <>
      {errors.form && (
        <p className="profile-edit__error" role="alert">
          {errors.form}
        </p>
      )}
      <div className="profile-edit__actions">
        <button type="button" className="profile-edit__secondary" onClick={onClose} disabled={submitting}>
          Cancelar
        </button>
        <button type="submit" form="profile-edit-form" className="profile-edit__submit" disabled={submitting}>
          {submitting ? 'Salvando...' : 'Salvar'}
        </button>
      </div>
    </>
  );

  const fieldError = (name) =>
    errors[name] && (
      <p className="profile-edit__error" role="alert">
        {errors[name]}
      </p>
    );

  return (
    <Modal title={TITLES[scope]} onClose={submitting ? undefined : onClose} closeOnBackdrop={false} footer={footer}>
      <form id="profile-edit-form" className="profile-edit" onSubmit={handleSubmit} noValidate>
        {showBasic && (
          <>
            <div className="profile-edit__photo">
              <div className="profile-edit__avatar">
                {photo?.type === 'file' ? <img src={photo.previewUrl} alt="Pré-visualização da nova foto" /> : <Avatar user={shownPhotoUser} size={96} />}
              </div>
              <div className="profile-edit__photo-actions">
                <input ref={fileRef} type="file" className="sr-only" accept={PHOTO_TYPES.join(',')} tabIndex={-1} aria-hidden="true" onChange={chooseFile} />
                <button type="button" className="profile-edit__secondary" onClick={() => fileRef.current?.click()} disabled={submitting} aria-describedby={photoHintId}>
                  Alterar foto
                </button>
                {canRemovePhoto && (
                  <button type="button" className="profile-edit__secondary" onClick={removeCurrentPhoto} disabled={submitting}>
                    Remover foto
                  </button>
                )}
              </div>
              <p id={photoHintId} className="profile-edit__hint">
                JPG, PNG ou WebP, até {MAX_PHOTO_BYTES / (1024 * 1024)} MB.
              </p>
              {fieldError('imagem')}
            </div>

            <div className="profile-edit__field">
              <label htmlFor={ids.nome}>Nome</label>
              <input
                id={ids.nome}
                type="text"
                autoComplete="given-name"
                maxLength={LIMITS.nome}
                value={nome}
                disabled={submitting}
                aria-invalid={errors.nome ? 'true' : undefined}
                onChange={(e) => {
                  setNome(e.target.value);
                  clearError('nome');
                }}
              />
              {fieldError('nome')}
            </div>

            <div className="profile-edit__field">
              <label htmlFor={ids.sobrenome}>Sobrenome</label>
              <input
                id={ids.sobrenome}
                type="text"
                autoComplete="family-name"
                maxLength={LIMITS.sobrenome}
                value={sobrenome}
                disabled={submitting}
                aria-invalid={errors.sobrenome ? 'true' : undefined}
                onChange={(e) => {
                  setSobrenome(e.target.value);
                  clearError('sobrenome');
                }}
              />
              {fieldError('sobrenome')}
            </div>
          </>
        )}

        {showAbout && (
          <div className="profile-edit__field">
            <label htmlFor={ids.sobre}>Sobre mim</label>
            <textarea
              id={ids.sobre}
              rows={5}
              maxLength={LIMITS.sobreMim}
              value={sobre}
              disabled={submitting}
              aria-invalid={errors.sobreMim ? 'true' : undefined}
              onChange={(e) => {
                setSobre(e.target.value);
                clearError('sobreMim');
              }}
            />
            <p className="profile-edit__counter" aria-hidden="true">
              {[...sobre].length}/{LIMITS.sobreMim}
            </p>
            {fieldError('sobreMim')}
          </div>
        )}

        {showEducation && (
          <div className="profile-edit__field">
            <label htmlFor={ids.formacao}>Formação</label>
            <textarea
              id={ids.formacao}
              rows={3}
              maxLength={LIMITS.formacao}
              value={formacao}
              disabled={submitting}
              aria-invalid={errors.formacao ? 'true' : undefined}
              onChange={(e) => {
                setFormacao(e.target.value);
                clearError('formacao');
              }}
            />
            <p className="profile-edit__counter" aria-hidden="true">
              {[...formacao].length}/{LIMITS.formacao}
            </p>
            {fieldError('formacao')}
          </div>
        )}

        {showContact && (
          <>
            <div className="profile-edit__field">
              <label htmlFor={ids.email}>E-mail de contato</label>
              <input
                id={ids.email}
                type="email"
                autoComplete="off"
                maxLength={LIMITS.email}
                value={email}
                disabled={submitting}
                aria-invalid={errors.email ? 'true' : undefined}
                onChange={(e) => {
                  setEmail(e.target.value);
                  clearError('email');
                }}
              />
              {fieldError('email')}
            </div>

            <div className="profile-edit__field">
              <label htmlFor={ids.telefone}>Telefone</label>
              <input
                id={ids.telefone}
                type="tel"
                autoComplete="off"
                maxLength={LIMITS.telefone}
                placeholder="(71) 91234-5678"
                value={telefone}
                disabled={submitting}
                aria-invalid={errors.telefone ? 'true' : undefined}
                onChange={(e) => {
                  setTelefone(e.target.value);
                  clearError('telefone');
                }}
              />
              {fieldError('telefone')}
            </div>

            <fieldset className="profile-edit__links">
              <legend>Links</legend>
              {links.map((link, index) => (
                <div key={link.key} className="profile-edit__link-row">
                  <div className="profile-edit__field">
                    <label htmlFor={`${ids.email}-t${index}`}>Nome do link {index + 1}</label>
                    <input
                      id={`${ids.email}-t${index}`}
                      type="text"
                      placeholder="LinkedIn"
                      maxLength={LIMITS.linkTitulo}
                      value={link.titulo}
                      disabled={submitting}
                      aria-invalid={errors[`row.${index}.titulo`] ? 'true' : undefined}
                      onChange={(e) => {
                        setLink(link.key, 'titulo', e.target.value);
                        clearError(`row.${index}.titulo`);
                      }}
                    />
                    {fieldError(`row.${index}.titulo`)}
                  </div>
                  <div className="profile-edit__field">
                    <label htmlFor={`${ids.email}-u${index}`}>Endereço do link {index + 1}</label>
                    <input
                      id={`${ids.email}-u${index}`}
                      type="text"
                      inputMode="url"
                      autoCapitalize="none"
                      spellCheck="false"
                      placeholder="linkedin.com/in/seu-perfil"
                      maxLength={LIMITS.linkUrl}
                      value={link.url}
                      disabled={submitting}
                      aria-invalid={errors[`row.${index}.url`] ? 'true' : undefined}
                      onChange={(e) => {
                        setLink(link.key, 'url', e.target.value);
                        clearError(`row.${index}.url`);
                      }}
                    />
                    {fieldError(`row.${index}.url`)}
                  </div>
                  <button
                    type="button"
                    className="profile-edit__icon-button"
                    aria-label={`Remover link ${index + 1}`}
                    onClick={() => {
                      setLinks((current) => current.filter((l) => l.key !== link.key));
                      clearError();
                    }}
                    disabled={submitting}
                  >
                    <Trash2 aria-hidden="true" focusable="false" size={18} />
                  </button>
                </div>
              ))}
              {links.length < LIMITS.links ? (
                <button type="button" className="profile-edit__add" onClick={addLink} disabled={submitting}>
                  <Plus aria-hidden="true" focusable="false" size={18} /> Adicionar link
                </button>
              ) : (
                <p className="profile-edit__hint">Você pode ter até {LIMITS.links} links.</p>
              )}
            </fieldset>
          </>
        )}
      </form>
    </Modal>
  );
}
