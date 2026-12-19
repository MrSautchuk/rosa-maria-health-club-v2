import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useToast } from '../../components/Toast.jsx';
import { Field, ConfirmDialog } from '../../components/ui.jsx';
import { TimeField } from './ScheduleForm.jsx';
import { addDays, formatDateBR, toISODate } from '../../../shared/domain/time.js';
import { validateRescheduleTarget } from '../../../shared/domain/validation.js';

/**
 * Remarca uma falta. O atendimento original continua registrado (com a falta);
 * o novo é criado como "Remarcação" e ligado ao original.
 */
export function RescheduleForm({ appt, onDone, onCancel }) {
  const suggested = appt.date >= toISODate() ? addDays(appt.date, 1) : toISODate();
  const [v, setV] = useState({ date: suggested, start_time: appt.start_time, duration_min: appt.duration_min });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [full, setFull] = useState(null);
  const toast = useToast();
  const set = (k, val) => { setV((s) => ({ ...s, [k]: val })); setErrors((e) => ({ ...e, [k]: undefined, form: undefined })); };

  async function submit(force = false) {
    const payload = { ...v, duration_min: Number(v.duration_min), force };
    const errs = validateRescheduleTarget(payload);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const r = await api.post(`/appointments/${appt.id}/reschedule`, payload);
      setFull(null);
      toast.success(`Remarcado para ${formatDateBR(r.date)} às ${r.start_time}.`);
      onDone?.(r);
    } catch (err) {
      if (err.code === 'CAPACITY') setFull(err);
      else setErrors({ ...err.fieldErrors, form: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack" noValidate onSubmit={(e) => { e.preventDefault(); submit(false); }}>
      <p className="small muted">
        A falta de {formatDateBR(appt.date)} às {appt.start_time} continua no histórico. O novo horário aparecerá na agenda como <strong>remarcação</strong>.
      </p>
      {errors.form && <div className="notice notice-danger" role="alert"><AlertTriangle aria-hidden="true" />{errors.form}</div>}
      <div className="form-grid">
        <Field label="Nova data" error={errors.date}>
          {(a) => <input className="input num" type="date" {...a} value={v.date} onChange={(e) => set('date', e.target.value)} />}
        </Field>
        <Field label="Duração (minutos)" error={errors.duration_min}>
          {(a) => <input className="input num" type="number" min={10} max={240} step={5} {...a} value={v.duration_min} onChange={(e) => set('duration_min', e.target.value)} />}
        </Field>
      </div>
      <TimeField label="Novo horário" value={v.start_time} onChange={(t) => set('start_time', t)} error={errors.start_time} />
      <div className="form-actions">
        {onCancel && <button type="button" className="btn btn-secondary btn-lg" onClick={onCancel}>Cancelar</button>}
        <button className="btn btn-primary btn-lg" disabled={busy}>{busy && <span className="spinner" aria-hidden="true" />}Confirmar remarcação</button>
      </div>
      <ConfirmDialog open={!!full} title="Horário de destino cheio"
        message={<>
          <p>{full?.message}</p>
          {full?.data?.occupants?.length > 0 && <p className="muted">Neste horário: {full.data.occupants.join(', ')}.</p>}
          <p>Deseja encaixar mesmo assim?</p>
        </>}
        confirmLabel="Encaixar mesmo assim" busy={busy}
        onCancel={() => setFull(null)} onConfirm={() => submit(true)} />
    </form>
  );
}
