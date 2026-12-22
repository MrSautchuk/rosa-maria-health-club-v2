import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Info, AlertTriangle } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { api } from '../../lib/api.js';
import { useToast } from '../../components/Toast.jsx';
import { Loading, ErrorState, Field, initialsOf } from '../../components/ui.jsx';
import { toISODate } from '../../../shared/domain/time.js';
import { validateAssessment } from '../../../shared/domain/validation.js';
import { mobileAssessmentMessage, ASSESSMENT_SAVED_HERE } from '../../../shared/domain/mobile-assessment.js';
import { assessmentOp } from '../../lib/offline-ops.js';
import { enqueueOp, removeOp } from '../../lib/sync-outbox.js';
import { newUid } from '../../lib/uid.js';

/**
 * Lançar avaliação física pelo celular (W09, CA-11.7). Só cria: as avaliações anteriores e a
 * evolução ficam no computador (RN-02). A avaliação entra na fila do celular antes do sucesso
 * (ADR-0002 §1). Com internet, a API recebe e a operação sai da fila; sem internet, ela fica
 * na fila e o laço de sincronização envia depois.
 */
export function AssessmentMobile({ id }) {
  const appt = useApi(`/appointments/${id}`);
  const types = useApi('/measurement-types');
  const navigate = useNavigate();
  const toast = useToast();
  const [v, setV] = useState({ date: toISODate(), notes: '', values: {} });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState(null);
  const [busy, setBusy] = useState(false);
  const a = appt.data;
  const back = () => navigate(`/atendimento/${id}`);

  const setValue = (typeId, value) => {
    setV((s) => ({ ...s, values: { ...s.values, [typeId]: value } }));
    setErrors((e) => ({ ...e, [`values.${typeId}`]: undefined }));
    setMessage(null);
  };

  async function save(e) {
    e.preventDefault();
    const errs = validateAssessment(v);
    setErrors(errs);
    const text = mobileAssessmentMessage(errs);
    setMessage(text);
    if (text || !a) return;
    setBusy(true);
    // Operação gravada na fila antes de qualquer envio: sem internet ela não se perde.
    const uid = newUid();
    const queued = assessmentOp(a.student_id, v, { uid });
    enqueueOp(queued);
    try {
      // Mesmo uid da operação da fila: se o envio da fila chegar antes ou depois, o computador não cria duas.
      await api.post(`/students/${a.student_id}/assessments`, { ...v, assessment_uid: uid });
      removeOp(queued.op_uid);
      toast.success('Avaliação enviada ao computador.');
      navigate(`/atendimento/${id}`);
    } catch (err) {
      if (err.status === 0) {
        // Sem rede: fica na fila (T-09.4) e o laço envia na próxima conexão.
        toast.success(ASSESSMENT_SAVED_HERE);
        navigate(`/atendimento/${id}`);
        return;
      }
      removeOp(queued.op_uid);
      setErrors(err.fieldErrors ?? {});
      setMessage(err.message);
    } finally { setBusy(false); }
  }

  const header = (
    <header className="m-head">
      <div className="m-sub-head">
        <button type="button" className="m-icon-btn" onClick={back} aria-label="Voltar para o atendimento"><ChevronLeft /></button>
        {a && <span className="initials" aria-hidden="true">{initialsOf(a.student_name)}</span>}
        <div className="grow">
          <div className="m-sub-title">Nova avaliação</div>
          {a && <div className="m-slot-meta" style={{ marginTop: 2, justifyContent: 'flex-start' }}>{a.student_name}</div>}
        </div>
      </div>
    </header>
  );

  if (!a || !types.data) {
    const failed = appt.error || types.error;
    return (
      <>
        {header}
        <main className="m-body">
          {failed ? <ErrorState error={failed} onRetry={() => { appt.reload(); types.reload(); }} /> : <Loading rows={4} />}
        </main>
      </>
    );
  }

  return (
    <>
      {header}
      <form className="m-body" onSubmit={save} noValidate>
        <div className="notice notice-info" style={{ marginBottom: 16 }}>
          <Info aria-hidden="true" />
          <span>As avaliações anteriores e a evolução ficam no computador.</span>
        </div>
        {message && <div className="notice notice-warning" role="alert" style={{ marginBottom: 16 }}><AlertTriangle aria-hidden="true" />{message}</div>}

        <Field label="Data da avaliação" error={errors.date}>
          {(f) => <input className="input num" type="date" {...f} max={toISODate()} value={v.date} onChange={(e) => setV((s) => ({ ...s, date: e.target.value }))} />}
        </Field>

        {types.data.map((t) => (
          <Field key={t.id} label={`${t.name} (${t.unit})`} optional error={errors[`values.${t.id}`]}>
            {(f) => <input className="input num" inputMode="decimal" {...f} value={v.values[t.id] ?? ''} onChange={(e) => setValue(t.id, e.target.value)} />}
          </Field>
        ))}

        <Field label="Observação" optional>
          {(f) => <textarea className="textarea" {...f} value={v.notes} onChange={(e) => setV((s) => ({ ...s, notes: e.target.value }))} />}
        </Field>

        <div style={{ position: 'sticky', bottom: 0, padding: 'var(--s-3) 0', background: 'var(--bg)', scrollPaddingBottom: 96 }}>
          <button className="btn btn-primary btn-lg btn-block" disabled={busy}>
            {busy && <span className="spinner" aria-hidden="true" />}{busy ? 'Salvando…' : 'Salvar avaliação'}
          </button>
        </div>
      </form>
    </>
  );
}
