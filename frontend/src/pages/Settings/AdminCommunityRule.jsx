import { useEffect, useId, useRef, useState } from 'react';
import Modal from '../../components/Modal/Modal.jsx';
import {
  getErrorMessage,
  getFieldErrors,
  getRuleAdminOverview,
  publishRule,
} from '../../services/communityRuleService.js';
import { formatDate, formatDateTime } from '../../utils/formatDate.js';
import SettingsPage from './SettingsPage.jsx';
import './Rule.css';

// Mesmos limites do servidor (server/src/validators/regraComunidade.validator.js).
// O servidor é quem decide; aqui só avisamos antes para a pessoa não perder tempo.
const TEXT_MIN = 20;
const TEXT_MAX = 4000;

// Mesma "limpeza" do servidor: quebras de linha iguais e sem espaço sobrando nas pontas.
const clean = (value) => value.replace(/\r\n?/g, '\n').trim();

const authorName = (author) => (author ? `${author.nome} ${author.sobrenome}` : 'Administrador removido');

/**
 * Administração > Regra da Comunidade (só administradores; o servidor também confere).
 *
 * Editar = publicar uma NOVA VERSÃO. A versão antiga nunca é alterada e fica no histórico,
 * e todos os alunos precisam aceitar a nova no próximo acesso.
 */
export default function AdminCommunityRule() {
  const [load, setLoad] = useState({ status: 'loading' }); // loading | ready | error
  const [reloadKey, setReloadKey] = useState(0);
  const [draft, setDraft] = useState(''); // texto no campo
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [fieldError, setFieldError] = useState('');
  const [banner, setBanner] = useState(null); // { type: 'success' | 'error', message, outdated? }

  // true = ao recarregar o painel, mantém o que a pessoa já digitou
  const keepDraftRef = useRef(false);

  const textareaId = useId();
  const helpId = useId();
  const errorId = useId();
  const confirmTextId = useId();

  useEffect(() => {
    let cancelled = false;

    getRuleAdminOverview()
      .then((overview) => {
        if (cancelled) return;
        setLoad({ status: 'ready', overview });
        if (!keepDraftRef.current) setDraft(overview.versoes[0]?.texto ?? '');
        keepDraftRef.current = false;
      })
      .catch((error) => {
        if (!cancelled) setLoad({ status: 'error', message: getErrorMessage(error) });
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  function reload({ keepDraft = false } = {}) {
    keepDraftRef.current = keepDraft;
    setLoad((previous) => (previous.status === 'ready' ? previous : { status: 'loading' }));
    setReloadKey((key) => key + 1);
  }

  const overview = load.status === 'ready' ? load.overview : null;
  const current = overview?.versoes[0] ?? null; // a vigente é sempre a primeira
  const isFirstRule = overview !== null && current === null;

  const cleaned = clean(draft);
  const changed = cleaned !== clean(current?.texto ?? '');
  const lengthOk = cleaned.length >= TEXT_MIN && cleaned.length <= TEXT_MAX;
  const canPublish = overview !== null && changed && lengthOk && !publishing;

  function handleSubmit(event) {
    event.preventDefault();
    if (canPublish) setConfirmOpen(true);
  }

  async function handlePublish() {
    setPublishing(true);
    setBanner(null);
    setFieldError('');

    try {
      const updated = await publishRule({ texto: cleaned, baseId: current?.id ?? null });
      setLoad({ status: 'ready', overview: updated });
      setDraft(updated.versoes[0].texto);
      setBanner({
        type: 'success',
        message: 'Nova versão publicada. Os alunos precisarão aceitá-la no próximo acesso.',
      });
    } catch (error) {
      const fields = getFieldErrors(error);
      if (fields.texto) {
        setFieldError(fields.texto);
      } else {
        setBanner({ type: 'error', message: getErrorMessage(error), outdated: error.code === 'RULE_OUTDATED' });
      }
    } finally {
      setPublishing(false);
      setConfirmOpen(false);
    }
  }

  return (
    <SettingsPage title="Regra da Comunidade">
      {load.status === 'loading' && (
        <p className="rule__status" role="status">
          Carregando…
        </p>
      )}

      {load.status === 'error' && (
        <div className="settings-notice settings-notice--error" role="alert">
          {load.message}
          <div className="settings-notice__action">
            <button type="button" className="settings-btn settings-btn--secondary" onClick={() => reload()}>
              Tentar novamente
            </button>
          </div>
        </div>
      )}

      {overview && (
        <>
          {banner && (
            <div
              className={`settings-notice settings-notice--${banner.type}`}
              role={banner.type === 'error' ? 'alert' : 'status'}
            >
              {banner.message}
              {banner.outdated && (
                <div className="settings-notice__action">
                  <button
                    type="button"
                    className="settings-btn settings-btn--secondary"
                    onClick={() => {
                      setBanner(null);
                      reload({ keepDraft: true });
                    }}
                  >
                    Atualizar versões (mantém o seu texto)
                  </button>
                </div>
              )}
            </div>
          )}

          {isFirstRule ? (
            <p className="settings-notice">
              Nenhuma regra cadastrada. Enquanto não houver uma regra, nenhum aluno consegue entrar no Nexus.
            </p>
          ) : (
            <section className="rule__summary" aria-label="Situação da regra vigente">
              <p className="rule__meta">
                Vigente desde {formatDateTime(current.data)}, publicada por {authorName(current.publicadaPor)}
                {current.publicadaPor?.username ? ` (@${current.publicadaPor.username})` : ''}.
              </p>
              {overview.aceites && (
                <p className="rule__meta">
                  <progress
                    className="rule__progress"
                    max={Math.max(overview.aceites.total, 1)}
                    value={overview.aceites.aceitaram}
                    aria-label="Alunos ativos que aceitaram a regra vigente"
                  />
                  <span>
                    {overview.aceites.aceitaram} de {overview.aceites.total} alunos ativos já aceitaram esta versão.
                  </span>
                </p>
              )}
            </section>
          )}

          <form className="rule__form" onSubmit={handleSubmit} noValidate>
            <label className="rule__label" htmlFor={textareaId}>
              {isFirstRule ? 'Texto da regra' : 'Texto da nova versão'}
            </label>

            <textarea
              id={textareaId}
              className="rule__textarea"
              rows={14}
              maxLength={TEXT_MAX}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                setFieldError('');
              }}
              aria-invalid={fieldError ? 'true' : undefined}
              aria-describedby={fieldError ? `${helpId} ${errorId}` : helpId}
            />

            <div className="rule__form-footer">
              <p id={helpId} className="rule__help">
                {changed
                  ? `Mínimo de ${TEXT_MIN} caracteres.`
                  : 'Altere o texto para poder publicar uma nova versão.'}
              </p>
              <p className="rule__counter" aria-hidden="true">
                {draft.length}/{TEXT_MAX}
              </p>
            </div>

            {fieldError && (
              <p id={errorId} className="rule__field-error" role="alert">
                {fieldError}
              </p>
            )}

            <button type="submit" className="settings-btn settings-btn--primary" disabled={!canPublish}>
              {isFirstRule ? 'Publicar regra' : 'Publicar nova versão'}
            </button>
          </form>

          {overview.versoes.length > 0 && (
            <section className="rule__history" aria-labelledby="rule-history-title">
              <h3 id="rule-history-title" className="rule__history-title">
                Histórico de versões
              </h3>
              <ul className="rule__history-list">
                {overview.versoes.map((version) => (
                  <li key={version.id}>
                    <details className="rule__version">
                      <summary>
                        <span>
                          {formatDateTime(version.data)} · {authorName(version.publicadaPor)}
                        </span>
                        {version.vigente && <span className="rule__badge">Vigente</span>}
                      </summary>
                      <div className="rule__text">{version.texto}</div>
                    </details>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {confirmOpen && (
        <Modal
          title={isFirstRule ? 'Publicar a regra?' : 'Publicar nova versão?'}
          role="alertdialog"
          describedBy={confirmTextId}
          closeOnBackdrop={!publishing}
          onClose={() => {
            if (!publishing) setConfirmOpen(false);
          }}
          footer={
            <div className="rule__modal-actions">
              <button
                type="button"
                className="settings-btn settings-btn--secondary"
                onClick={() => setConfirmOpen(false)}
                disabled={publishing}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="settings-btn settings-btn--primary"
                onClick={handlePublish}
                disabled={publishing}
              >
                {publishing ? 'Publicando…' : 'Publicar'}
              </button>
            </div>
          }
        >
          <p id={confirmTextId} className="rule__confirm-text">
            {isFirstRule
              ? 'Depois de publicada, os alunos poderão entrar e deverão ler e aceitar a regra no primeiro acesso.'
              : `Todos os alunos precisarão ler e aceitar a regra novamente no próximo acesso. A versão atual (de ${formatDate(current.data)}) continua guardada no histórico.`}
          </p>
        </Modal>
      )}
    </SettingsPage>
  );
}
