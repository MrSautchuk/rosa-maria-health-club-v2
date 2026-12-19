import { useState } from 'react';
import { Plus, AlertTriangle } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useToast } from '../../components/Toast.jsx';
import { Field } from '../../components/ui.jsx';
import { toISODate } from '../../../shared/domain/time.js';
import { validateAssessment, validateMeasurementType } from '../../../shared/domain/validation.js';

/** Formulário de nova medida (reaproveitado em Configurações). */
export function NewMeasurementType({ onCreated }) {
  const [v, setV] = useState({ name: '', unit: 'cm' });
  const [errors, setErrors] = useState({});
  const toast = useToast();
  async function add() {
    const errs = validateMeasurementType(v);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    try {
      const t = await api.post('/measurement-types', v);
      toast.success(`Medida "${t.name}" adicionada.`);
      setV({ name: '', unit: 'cm' });
      onCreated?.(t);
    } catch (e) { setErrors(e.fieldErrors); toast.error(e.message); }
  }
  return (
    <div className="row" style={{ alignItems: 'flex-start' }}>
      <Field label="Nova medida" error={errors.name} className="grow">
        {(a) => <input className="input" {...a} placeholder="Ex.: Coxa, Panturrilha" value={v.name} onChange={(e) => setV((s) => ({ ...s, name: e.target.value }))} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />}
      </Field>
      <Field label="Unidade" error={errors.unit}>
        {(a) => <input className="input" {...a} style={{ width: 90 }} value={v.unit} onChange={(e) => setV((s) => ({ ...s, unit: e.target.value }))} />}
      </Field>
      <button type="button" className="btn btn-secondary" style={{ marginTop: 26 }} onClick={add}><Plus aria-hidden="true" />Adicionar medida</button>
    </div>
  );
}

export function AssessmentForm({ studentId, initial, types, onSaved, onCancel, onTypesChanged }) {
  const [v, setV] = useState({
    date: initial?.date ?? toISODate(),
    notes: initial?.notes ?? '',
    values: Object.fromEntries(Object.entries(initial?.values ?? {}).map(([k, x]) => [k, String(x).replace('.', ',')])),
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const setValue = (id, val) => { setV((s) => ({ ...s, values: { ...s.values, [id]: val } })); setErrors((e) => ({ ...e, values: undefined, [`values.${id}`]: undefined })); };

  async function submit(e) {
    e.preventDefault();
    const errs = validateAssessment(v);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      if (initial) await api.put(`/assessments/${initial.id}`, v);
      else await api.post(`/students/${studentId}/assessments`, v);
      toast.success('Avaliação salva.');
      onSaved();
    } catch (err) { setErrors(err.fieldErrors); toast.error(err.message); } finally { setBusy(false); }
  }

  return (
    <form className="stack" onSubmit={submit} noValidate>
      <Field label="Data da avaliação" error={errors.date}>
        {(a) => <input className="input num" type="date" {...a} style={{ maxWidth: 200 }} value={v.date} max={toISODate()} onChange={(e) => setV((s) => ({ ...s, date: e.target.value }))} />}
      </Field>
      {errors.values && <div className="notice notice-warning" role="alert"><AlertTriangle aria-hidden="true" />{errors.values}</div>}
      <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))' }}>
        {types.map((t) => (
          <Field key={t.id} label={`${t.name} (${t.unit})`} optional error={errors[`values.${t.id}`]}>
            {(a) => <input className="input num" inputMode="decimal" {...a} value={v.values[t.id] ?? ''} onChange={(e) => setValue(t.id, e.target.value)} />}
          </Field>
        ))}
      </div>
      <details>
        <summary className="small" style={{ cursor: 'pointer', color: 'var(--gold-ink)', fontWeight: 600 }}>Adicionar um novo tipo de medida</summary>
        <div style={{ marginTop: 12 }}><NewMeasurementType onCreated={onTypesChanged} /></div>
      </details>
      <Field label="Observação" optional>
        {(a) => <textarea className="textarea" {...a} value={v.notes} onChange={(e) => setV((s) => ({ ...s, notes: e.target.value }))} />}
      </Field>
      <div className="form-actions">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancelar</button>
        <button className="btn btn-primary" disabled={busy}>{busy && <span className="spinner" aria-hidden="true" />}Salvar avaliação</button>
      </div>
    </form>
  );
}
