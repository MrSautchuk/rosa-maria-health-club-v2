import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useToast } from '../../components/Toast.jsx';
import { Dialog, ErrorState } from '../../components/ui.jsx';
import { buildWhatsAppProgressSummary, evolutionSummary } from '../../../shared/domain/evolution.js';
import { addDays, toISODate } from '../../../shared/domain/time.js';

export function ProgressShareDialog({ open, student, attendance = [], onClose }) {
  const toast = useToast();
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  const [retrySeq, setRetrySeq] = useState(0);

  useEffect(() => {
    if (!open || !student?.id) {
      setError(null);
      setCopied(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setCopied(false);

    Promise.all([
      api.get(`/students/${student.id}/progression`),
      api.get(`/students/${student.id}/assessments`),
      api.get('/measurement-types?all=1'),
    ])
      .then(([progression, assessments, types]) => {
        if (cancelled) return;
        const cutoff = addDays(toISODate(), -29);
        const attendance30d = attendance.filter((a) => a.attendance === 'presente' && a.date >= cutoff).length;
        const usedTypes = (types ?? []).filter((t) => t.active || (assessments ?? []).some((a) => a.values?.[t.id] != null));
        const assessmentsSummary = evolutionSummary(assessments ?? [], usedTypes).filter((s) => s.points.length > 0);
        const summary = buildWhatsAppProgressSummary({
          studentName: student.name,
          phone: student.phone,
          attendance30d,
          loadProgression: progression ?? [],
          assessmentsSummary,
        });
        setText(summary.text);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err);
        setLoading(false);
      });

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, student?.id, retrySeq]);

  const { whatsappUrl } = buildWhatsAppProgressSummary({
    phone: student?.phone ?? '',
    customText: text,
  });

  async function copyText() {
    if (!text.trim()) return;
    try {
      await navigator.clipboard?.writeText(text);
      setCopied(true);
      toast.success('Resumo copiado para colar no WhatsApp.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error('Não foi possível copiar automaticamente. Selecione o texto abaixo e copie.');
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={student ? `Resumo para WhatsApp — ${student.name}` : 'Resumo de evolução'}
    >
      <div className="stack">
        <p className="small muted">
          Confira ou edite a mensagem antes de enviar pelo WhatsApp com os destaques de frequência, progressão de cargas e avaliações.
        </p>

        {loading && (
          <div className="row" style={{ padding: '16px 0' }}>
            <span className="spinner" aria-hidden="true" />
            <span className="small muted">Montando resumo do aluno…</span>
          </div>
        )}

        {error && (
          <ErrorState error={error} onRetry={() => setRetrySeq((n) => n + 1)} />
        )}

        {!loading && !error && (
          <>
            {!student?.phone && (
              <div className="notice">
                <span>Este aluno está sem telefone no cadastro — o WhatsApp abrirá para você escolher o contato na lista.</span>
              </div>
            )}

            <div className="field">
              <label className="field-label" htmlFor="wa-summary-text">Mensagem do resumo</label>
              <textarea
                id="wa-summary-text"
                className="textarea"
                rows={10}
                style={{ minHeight: 220 }}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </div>

            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={copyText} disabled={!text.trim()}>
                {copied ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />}
                {copied ? 'Copiado' : 'Copiar texto'}
              </button>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary"
              >
                <MessageCircle aria-hidden="true" />
                Abrir no WhatsApp
                <ExternalLink aria-hidden="true" size={14} />
              </a>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}
