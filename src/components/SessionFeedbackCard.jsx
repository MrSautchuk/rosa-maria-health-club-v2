import { useState } from 'react';
import { Activity, AlertTriangle, Check, Edit3 } from 'lucide-react';
import { api } from '../lib/api.js';
import { useToast } from './Toast.jsx';
import { formatDateBR } from '../../shared/domain/time.js';

const PAIN_OPTIONS = [
  { value: 'nenhuma', label: 'Nenhuma' },
  { value: 'leve', label: 'Leve' },
  { value: 'moderada', label: 'Moderada' },
  { value: 'forte', label: 'Forte' },
];

const PAIN_LABEL = Object.fromEntries(PAIN_OPTIONS.map((o) => [o.value, o.label]));

export function painTagClass(level) {
  if (level === 'forte') return 'tag-danger';
  if (level === 'moderada' || level === 'leve') return 'tag-warning';
  return '';
}

function formatPrevSummary(last) {
  if (!last) return null;
  const parts = [];
  if (last.rpe != null) parts.push(`RPE ${last.rpe}`);
  if (last.pain_level && last.pain_level !== 'nenhuma') {
    const label = PAIN_LABEL[last.pain_level]?.toLowerCase() ?? last.pain_level;
    parts.push(last.pain_region ? `Dor ${label} (${last.pain_region})` : `Dor ${label}`);
  }
  if (last.notes) parts.push(`"${last.notes}"`);
  if (!parts.length) return null;
  const ddmm = formatDateBR(last.date).slice(0, 5);
  return `Última aula (${ddmm}): ${parts.join(' · ')}`;
}

export function SessionFeedbackCard({ appt, onChange }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rpe, setRpe] = useState(appt.feedback?.rpe ?? null);
  const [painLevel, setPainLevel] = useState(appt.feedback?.pain_level ?? 'nenhuma');
  const [painRegion, setPainRegion] = useState(appt.feedback?.pain_region ?? '');
  const [notes, setNotes] = useState(appt.feedback?.notes ?? '');

  const fb = appt.feedback;
  const hasSaved = !!(fb && (fb.rpe != null || (fb.pain_level && fb.pain_level !== 'nenhuma') || fb.notes));
  const prevSummary = formatPrevSummary(appt.last_feedback);

  function openEditor() {
    setRpe(fb?.rpe ?? null);
    setPainLevel(fb?.pain_level ?? 'nenhuma');
    setPainRegion(fb?.pain_region ?? '');
    setNotes(fb?.notes ?? '');
    setEditing(true);
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const updated = await api.put(`/appointments/${appt.id}/feedback`, {
        rpe,
        pain_level: painLevel,
        pain_region: painLevel === 'nenhuma' ? '' : painRegion,
        notes,
      });
      onChange?.(updated);
      setEditing(false);
      toast.success('Feedback da sessão salvo.');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="session-feedback-card">
      <div className="session-feedback-head">
        <div className="session-feedback-title">
          <Activity aria-hidden="true" />
          <span>Feedback da sessão</span>
        </div>
        {!editing && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={openEditor}>
            <Edit3 aria-hidden="true" />
            {hasSaved ? 'Editar' : 'Registrar'}
          </button>
        )}
      </div>

      {prevSummary && <p className="session-feedback-prev">{prevSummary}</p>}

      {!editing ? (
        hasSaved ? (
          <div className="session-feedback-summary">
            <div className="m-card-tags" style={{ marginTop: 0 }}>
              {fb.rpe != null && <span className="tag tag-gold">RPE {fb.rpe}/10</span>}
              {fb.pain_level && fb.pain_level !== 'nenhuma' && (
                <span className={`tag ${painTagClass(fb.pain_level)}`}>
                  <AlertTriangle aria-hidden="true" />
                  Dor {PAIN_LABEL[fb.pain_level]?.toLowerCase()}
                  {fb.pain_region ? ` · ${fb.pain_region}` : ''}
                </span>
              )}
            </div>
            {fb.notes && <p className="small" style={{ marginTop: 6 }}>{fb.notes}</p>}
          </div>
        ) : (
          <p className="xs muted" style={{ margin: 0 }}>Sem registro de RPE ou dor nesta sessão.</p>
        )
      ) : (
        <form className="session-feedback-form" onSubmit={submit}>
          <div className="field">
            <span className="field-label">Percepção de esforço (RPE)</span>
            <div className="rpe-grid" role="group" aria-label="RPE de 1 a 10">
              {Array.from({ length: 10 }, (_, idx) => idx + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  className="chip"
                  aria-pressed={rpe === n}
                  onClick={() => setRpe(rpe === n ? null : n)}
                >
                  {n}
                </button>
              ))}
            </div>
            <span className="field-hint">1–3 leve · 4–6 moderado · 7–8 intenso · 9–10 máximo</span>
          </div>

          <div className="field">
            <span className="field-label">Dor ou desconforto</span>
            <div className="chips" role="group" aria-label="Nível de dor">
              {PAIN_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className="chip"
                  aria-pressed={painLevel === opt.value}
                  onClick={() => setPainLevel(opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {painLevel !== 'nenhuma' && (
            <div className="field">
              <label className="field-label" htmlFor={`pain-region-${appt.id}`}>Região do desconforto</label>
              <input
                id={`pain-region-${appt.id}`}
                className="input"
                type="text"
                maxLength={80}
                value={painRegion}
                onChange={(e) => setPainRegion(e.target.value)}
                placeholder="Região (ex.: joelho direito, lombar)"
              />
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor={`fb-notes-${appt.id}`}>
              Nota da sessão <span className="opt">(opcional)</span>
            </label>
            <textarea
              id={`fb-notes-${appt.id}`}
              className="textarea"
              rows={2}
              maxLength={500}
              style={{ minHeight: 68 }}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Como o aluno respondeu hoje? Ajuste para a próxima aula…"
            />
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary btn-sm" disabled={busy} onClick={() => setEditing(false)}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={busy}>
              <Check aria-hidden="true" />
              {busy ? 'Salvando…' : 'Salvar feedback'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
