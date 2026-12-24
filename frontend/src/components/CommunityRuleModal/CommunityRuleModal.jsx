import { useId, useState } from 'react';
import Button from '../Button/Button.jsx';
import Modal from '../Modal/Modal.jsx';
import './CommunityRuleModal.css';

/**
 * Modal da regra da comunidade, mostrado ao aluno que ainda não aceitou a regra atual.
 *
 * ATENÇÃO: marcar o checkbox só habilita o botão. Quem libera o acesso é o SERVIDOR,
 * depois de gravar o aceite (onAccept chama o backend).
 *
 * - rule: { id, texto }
 * - notice: aviso informativo (ex.: "a regra foi atualizada")
 * - onAccept(regraId): Promise. Se lançar erro, a mensagem aparece aqui e o aluno pode tentar de novo.
 * - onCancel(): X ou Esc (cancela o login). Clicar fora NÃO fecha, para não perder a leitura sem querer.
 *
 * Use key={rule.id}: ao mudar a regra, o modal recomeça (checkbox desmarcado).
 */
export default function CommunityRuleModal({ rule, notice, onAccept, onCancel }) {
    const [accepted, setAccepted] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');
    const checkboxId = useId();

    async function handleConfirm() {
        if (!accepted || submitting) return; // proteção extra (o botão já fica desabilitado)

        setError('');
        setSubmitting(true);
        try {
            await onAccept(rule.id);
        } catch (err) {
            setError(err.message);
        } finally {
            setSubmitting(false);
        }
    }

    // Durante o envio não dá para cancelar (evita ficar num estado incerto).
    function handleCancel() {
        if (!submitting) onCancel();
    }

    return (
        <Modal
            open
            title="Regra da comunidade"
            size="wide"
            closeOnBackdrop={false}
            onClose={handleCancel}
            footer={
                <Button type="button" fullWidth disabled={!accepted} loading={submitting} onClick={handleConfirm}>
                    {submitting ? 'Confirmando...' : 'Confirmar e continuar'}
                </Button>
            }
        >
            {notice && (
                <p className="rule-modal__notice" role="status">
                    {notice}
                </p>
            )}

            {/* O texto vem do servidor e é exibido como texto puro (o React escapa o conteúdo). */}
            <div className="rule-modal__text">{rule.texto}</div>

            <label className="rule-modal__check" htmlFor={checkboxId}>
                <input
                    id={checkboxId}
                    type="checkbox"
                    checked={accepted}
                    onChange={(event) => setAccepted(event.target.checked)}
                    disabled={submitting}
                />
                <span>Li e aceito a regra da comunidade.</span>
            </label>

            {error && (
                <p className="rule-modal__error" role="alert">
                    {error}
                </p>
            )}
        </Modal>
    );
}