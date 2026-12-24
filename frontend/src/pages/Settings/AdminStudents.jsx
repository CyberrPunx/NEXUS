import { useEffect, useId, useRef, useState } from 'react';
import Avatar from '../../components/Avatar/Avatar.jsx';
import ProfileLink from '../../components/ProfileLink/ProfileLink.jsx';
import EmptyState from '../../components/EmptyState/EmptyState.jsx';
import Modal from '../../components/Modal/Modal.jsx';
import {
  listStudents,
  parseStudentError,
  reactivateStudent,
  suspendStudent,
} from '../../services/studentAdminService.js';
import { formatDateTime } from '../../utils/formatDate.js';
import SettingsPage from './SettingsPage.jsx';
import './Students.css';

// Mesmos limites do servidor (server/src/validators/adminAlunos.validator.js).
// O servidor é quem decide; aqui só avisamos antes.
const REASON_MIN = 10;
const REASON_MAX = 1000;
const SEARCH_MAX = 100;
const SEARCH_DELAY_MS = 350;

const STATUS_LABEL = { ATIVO: 'Ativo', SUSPENSO: 'Suspenso' };

// Mesma "limpeza" do servidor: quebras de linha iguais e sem espaço sobrando nas pontas.
const clean = (value) => value.replace(/\r\n?/g, '\n').trim();

const fullName = (person) => `${person.nome} ${person.sobrenome}`;

/**
 * Administração > Alunos (só administradores; o servidor também confere).
 * Lista SÓ alunos (administradores nunca aparecem), com busca e filtro de situação.
 * Suspender e reativar exigem justificativa, que fica registrada no histórico de moderação.
 * "Desativada" é outra coisa: a PRÓPRIA pessoa desativou a conta (não há ação do administrador aqui;
 * ela volta sozinha ao entrar e escolher "Reativar conta"). A suspensão continua valendo por cima.
 */
export default function AdminStudents() {
  const [searchInput, setSearchInput] = useState('');
  const [busca, setBusca] = useState(''); // valor já "assentado" (depois da pausa na digitação)
  const [status, setStatus] = useState('');
  const [pagina, setPagina] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [data, setData] = useState(null); // última resposta boa (continua na tela durante o recarregamento)

  const [target, setTarget] = useState(null); // { student, action: 'suspend' | 'reactivate' }
  const [banner, setBanner] = useState(null); // { type: 'success' | 'error', message }
  const bannerRef = useRef(null);
  const settledSearch = useRef(''); // última busca aplicada

  const searchId = useId();
  const statusId = useId();

  // Espera a pessoa parar de digitar antes de buscar (evita uma requisição por tecla).
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      if (next === settledSearch.current) return;
      settledSearch.current = next;
      setBusca(next);
      setPagina(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    listStudents({ busca, status, pagina })
      .then((result) => {
        if (cancelled) return;
        // Página além do fim (ex.: o último aluno da página saiu do filtro): volta para a última.
        if (result.alunos.length === 0 && result.pagina > result.totalPaginas) {
          setPagina(result.totalPaginas);
          return;
        }
        setData(result);
        setLoadError('');
        setLoading(false);
      })
      .catch((error) => {
        if (cancelled) return;
        setLoadError(parseStudentError(error).message);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [busca, status, pagina, reloadKey]);

  // Depois de uma ação, o aviso recebe o foco (o botão que abriu o modal pode ter saído da lista).
  useEffect(() => {
    if (banner) bannerRef.current?.focus();
  }, [banner]);

  function reload() {
    setReloadKey((key) => key + 1);
  }

  function handleStatusChange(event) {
    setStatus(event.target.value);
    setPagina(1);
  }

  function handleDone(updated, action) {
    setTarget(null);
    setBanner({
      type: 'success',
      message:
        action === 'suspend'
          ? `${fullName(updated)} (@${updated.username}) foi suspenso(a) e já não consegue acessar o Nexus.`
          : `${fullName(updated)} (@${updated.username}) foi reativado(a).`,
    });
    reload(); // a lista e o total refletem o filtro atual
  }

  // 404/409: outro administrador agiu antes ou o aluno sumiu. Fecha, avisa e atualiza a lista.
  function handleConflict(message) {
    setTarget(null);
    setBanner({ type: 'error', message });
    reload();
  }

  const hasFilters = Boolean(busca) || Boolean(status);
  const students = data?.alunos ?? [];

  return (
    <SettingsPage title="Alunos">
      <p className="students__intro">
        Busque alunos e, quando necessário, suspenda ou reative o acesso. Toda ação exige uma justificativa, que fica
        registrada no histórico de moderação. Administradores não aparecem nesta lista.
      </p>

      {banner && (
        <div
          ref={bannerRef}
          tabIndex={-1}
          className={`settings-notice settings-notice--${banner.type} students__banner`}
          role={banner.type === 'error' ? 'alert' : 'status'}
        >
          {banner.message}
        </div>
      )}

      <form className="students__filters" role="search" onSubmit={(event) => event.preventDefault()}>
        <div className="students__filter students__filter--grow">
          <label htmlFor={searchId} className="students__label">
            Buscar aluno
          </label>
          <input
            id={searchId}
            className="students__input"
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            maxLength={SEARCH_MAX}
            placeholder="Nome, @usuário ou e-mail"
            autoComplete="off"
            spellCheck={false}
          />
        </div>
        <div className="students__filter">
          <label htmlFor={statusId} className="students__label">
            Situação
          </label>
          <select id={statusId} className="students__input" value={status} onChange={handleStatusChange}>
            <option value="">Todos</option>
            <option value="ATIVO">Ativos</option>
            <option value="SUSPENSO">Suspensos</option>
            <option value="DESATIVADA">Desativadas</option>
          </select>
        </div>
      </form>

      {loadError && (
        <div className="settings-notice settings-notice--error" role="alert">
          {loadError}
          <div className="settings-notice__action">
            <button type="button" className="settings-btn settings-btn--secondary" onClick={reload}>
              Tentar novamente
            </button>
          </div>
        </div>
      )}

      {!data && loading && (
        <p className="students__status" role="status">
          Carregando…
        </p>
      )}

      {data && (
        <section aria-label="Resultado da busca" aria-busy={loading} className={loading ? 'students__results students__results--loading' : 'students__results'}>
          <p className="students__count" role="status">
            {data.total === 1 ? '1 aluno' : `${data.total} alunos`}
            {hasFilters ? (data.total === 1 ? ' encontrado' : ' encontrados') : ''}
          </p>

          {students.length === 0 ? (
            <EmptyState title={hasFilters ? 'Nenhum aluno encontrado' : 'Ainda não há alunos cadastrados'}>
              {hasFilters ? 'Tente outro nome ou limpe os filtros.' : 'Quando alguém criar uma conta de aluno, ela aparece aqui.'}
            </EmptyState>
          ) : (
            <ul className="students__list">
              {students.map((student) => (
                <li key={student.id} className="students__item">
                  <div className="students__row">
                    <ProfileLink user={student} decorative className="profile-link--avatar">
                      {/* Conta desativada: ícone padrão no lugar da foto, como para os outros usuários */}
                      <Avatar user={student.desativada ? { ...student, imagem: null } : student} size={44} />
                    </ProfileLink>
                    <div className="students__info">
                      <p className="students__name">
                        <ProfileLink user={student}>{fullName(student)}</ProfileLink>
                        <span className={`students__badge students__badge--${student.status.toLowerCase()}`}>
                          {STATUS_LABEL[student.status]}
                        </span>
                        {student.desativada && <span className="students__badge students__badge--desativada">Desativada</span>}
                      </p>
                      <p className="students__meta">@{student.username}</p>
                      <p className="students__meta">{student.email}</p>
                    </div>
                    {student.status === 'ATIVO' ? (
                      <button
                        type="button"
                        className="settings-btn settings-btn--secondary students__danger"
                        onClick={() => setTarget({ student, action: 'suspend' })}
                        aria-label={`Suspender ${fullName(student)}`}
                      >
                        Suspender
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="settings-btn settings-btn--primary"
                        onClick={() => setTarget({ student, action: 'reactivate' })}
                        aria-label={`Reativar ${fullName(student)}`}
                      >
                        Reativar
                      </button>
                    )}
                  </div>

                  {student.desativada && (
                    <p className="students__deactivated">
                      A própria pessoa desativou a conta. Ela volta ao entrar no Nexus e escolher &quot;Reativar conta&quot;.
                    </p>
                  )}

                  {student.suspensao && (
                    <div className="students__suspension">
                      <p className="students__suspension-meta">
                        Suspenso em {formatDateTime(student.suspensao.data)}
                        {student.suspensao.por ? ` por ${fullName(student.suspensao.por)} (@${student.suspensao.por.username})` : ''}.
                      </p>
                      <p className="students__reason">{student.suspensao.justificativa}</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}

          {data.totalPaginas > 1 && (
            <nav className="students__pager" aria-label="Páginas de alunos">
              <button
                type="button"
                className="settings-btn settings-btn--secondary"
                onClick={() => setPagina(data.pagina - 1)}
                disabled={data.pagina <= 1 || loading}
              >
                Anterior
              </button>
              <span className="students__pager-text">
                Página {data.pagina} de {data.totalPaginas}
              </span>
              <button
                type="button"
                className="settings-btn settings-btn--secondary"
                onClick={() => setPagina(data.pagina + 1)}
                disabled={data.pagina >= data.totalPaginas || loading}
              >
                Próxima
              </button>
            </nav>
          )}
        </section>
      )}

      {target && (
        <ModerationModal
          key={`${target.action}-${target.student.id}`}
          student={target.student}
          action={target.action}
          onClose={() => setTarget(null)}
          onDone={handleDone}
          onConflict={handleConflict}
        />
      )}
    </SettingsPage>
  );
}

/** Pede a justificativa e confirma a suspensão ou a reativação de um aluno. */
function ModerationModal({ student, action, onClose, onDone, onConflict }) {
  const suspending = action === 'suspend';
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const textareaId = useId();
  const helpId = useId();
  const errorId = useId();
  const textId = useId();
  const textareaRef = useRef(null);

  const cleaned = clean(reason);

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    if (cleaned.length < REASON_MIN) {
      setFieldError(cleaned ? `A justificativa deve ter no mínimo ${REASON_MIN} caracteres.` : 'Escreva a justificativa.');
      textareaRef.current?.focus();
      return;
    }

    setSaving(true);
    try {
      const { aluno } = await (suspending ? suspendStudent : reactivateStudent)(student.id, { justificativa: cleaned });
      onDone(aluno, action);
    } catch (error) {
      const { message, code, fieldErrors } = parseStudentError(error);
      if (code === 'STUDENT_ALREADY_SUSPENDED' || code === 'STUDENT_ALREADY_ACTIVE' || code === 'STUDENT_NOT_FOUND') {
        onConflict(message);
        return;
      }
      if (fieldErrors.justificativa) setFieldError(fieldErrors.justificativa);
      else setFormError(message);
      setSaving(false);
    }
  }

  const formId = `moderation-form-${textareaId}`;

  return (
    <Modal
      title={suspending ? `Suspender @${student.username}?` : `Reativar @${student.username}?`}
      describedBy={textId}
      closeOnBackdrop={!saving}
      onClose={() => {
        if (!saving) onClose();
      }}
      footer={
        <div className="students__modal-actions">
          <button type="button" className="settings-btn settings-btn--secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <button
            type="submit"
            form={formId}
            className={suspending ? 'settings-btn settings-btn--primary students__confirm-danger' : 'settings-btn settings-btn--primary'}
            disabled={saving}
          >
            {saving ? 'Salvando…' : suspending ? 'Suspender aluno' : 'Reativar aluno'}
          </button>
        </div>
      }
    >
      <form id={formId} className="students__modal-form" onSubmit={handleSubmit} noValidate>
        <p id={textId} className="students__modal-text">
          {suspending
            ? `${fullName(student)} perde o acesso na hora, mesmo com o app aberto. As postagens continuam como estão. A justificativa fica registrada no histórico de moderação.`
            : `${fullName(student)} volta a poder entrar no Nexus (se houver uma regra nova, precisará aceitá-la). A justificativa fica registrada no histórico de moderação.`}
        </p>

        <label className="students__label" htmlFor={textareaId}>
          Justificativa
        </label>
        <textarea
          id={textareaId}
          ref={textareaRef}
          className="students__textarea"
          rows={5}
          maxLength={REASON_MAX}
          value={reason}
          disabled={saving}
          required
          onChange={(event) => {
            setReason(event.target.value);
            setFieldError('');
          }}
          aria-invalid={fieldError ? 'true' : undefined}
          aria-describedby={fieldError ? `${helpId} ${errorId}` : helpId}
        />
        <div className="students__textarea-footer">
          <p id={helpId} className="students__help">
            Mínimo de {REASON_MIN} caracteres.
          </p>
          <p className="students__counter" aria-hidden="true">
            {reason.length}/{REASON_MAX}
          </p>
        </div>

        {fieldError && (
          <p id={errorId} className="students__field-error" role="alert">
            {fieldError}
          </p>
        )}
        {formError && (
          <p className="settings-notice settings-notice--error" role="alert">
            {formError}
          </p>
        )}
      </form>
    </Modal>
  );
}
