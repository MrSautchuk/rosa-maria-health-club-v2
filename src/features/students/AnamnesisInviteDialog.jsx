import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useToast } from '../../components/Toast.jsx';
import { Dialog, ErrorState } from '../../components/ui.jsx';
import { buildWhatsAppAnamnesisUrl } from '../../../shared/domain/health.js';
import { formatDateBR } from '../../../shared/domain/time.js';

export function AnamnesisInviteDialog({ open, student, onClose, onCreated }) {
  const toast = useToast();
  const [invite, setInvite] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [retrySeq, setRetrySeq] = useState(0);

  useEffect(() => {
    if (!open || !student?.id) {
      setInvite(null);
      setError(null);
      setCopied(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setCopied(false);
    api.post(`/students/${student.id}/anamnesis-invite`)
      .then((res) => {
        if (cancelled) return;
        setInvite(res);
        setLoading(false);
        onCreated?.(res);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err);
        setLoading(false);
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, student?.id, retrySeq]);

  const fullUrl = invite ? `${window.location.origin}${invite.path}` : '';
  const waUrl = invite ? buildWhatsAppAnamnesisUrl(invite.student_phone, invite.student_name, fullUrl) : '#';

  async function copyLink() {
    if (!fullUrl) return;
    try {
      await navigator.clipboard?.writeText(fullUrl);
      setCopied(true);
      toast.success('Link copiado! Agora é só colar para o aluno.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error('Não foi possível copiar automaticamente. Selecione o link abaixo e copie.');
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={student ? `Anamnese do aluno — ${student.name}` : 'Enviar anamnese'}
    >
      <div className="stack">
        <p className="small muted">
          Envie o link exclusivo pelo WhatsApp. Ao preencher e enviar no celular, as respostas ficam salvas direto na ficha do aluno (sem precisar de cadastro nem senha).
        </p>

        {loading && (
          <div className="row" style={{ padding: '16px 0' }}>
            <span className="spinner" aria-hidden="true" />
            <span className="small muted">Gerando link exclusivo de preenchimento…</span>
          </div>
        )}

        {error && (
          <ErrorState error={error} onRetry={() => setRetrySeq((n) => n + 1)} />
        )}

        {invite && (
          <>
            <div className="stack-sm">
              <span className="field-label">Link exclusivo da anamnese</span>
              <div className="anamnesis-invite-link">
                <code className="grow">{fullUrl}</code>
                <button type="button" className="btn btn-secondary btn-sm" onClick={copyLink}>
                  {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                  {copied ? 'Copiado' : 'Copiar'}
                </button>
              </div>
              <span className="field-hint">
                Link de uso único · válido até {formatDateBR(invite.expires_at.slice(0, 10))}. Ao gerar este link, eventuais links pendentes anteriores foram substituídos.
              </span>
            </div>

            {!invite.student_phone && (
              <div className="notice">
                <span>Este aluno está sem telefone no cadastro — o WhatsApp abrirá para você escolher o contato na lista.</span>
              </div>
            )}

            <div className="row" style={{ gap: 10 }}>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary grow"
              >
                <MessageCircle aria-hidden="true" />Enviar no WhatsApp
              </a>
              <a
                href={invite.path}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-secondary"
              >
                <ExternalLink aria-hidden="true" />Abrir formulário
              </a>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
