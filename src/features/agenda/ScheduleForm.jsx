import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { useSettings } from '../../lib/settings.jsx';
import { useToast } from '../../components/Toast.jsx';
import { Field, ConfirmDialog } from '../../components/ui.jsx';
import { COMMON_TIMES } from '../../../shared/domain/schedule.js';
import { WEEKDAYS, WEEK_ORDER } from '../../../shared/domain/time.js';
import { validateScheduleEntry } from '../../../shared/domain/validation.js';
import { findRestrictionConflicts } from '../../../shared/domain/health.js';

export function TimeField({ value, onChange, error, label = 'Horário de início' }) {
  return (
    <Field label={label} error={error} hint="Use os atalhos ou digite qualquer horário, ex.: 07:30.">
      {(a11y) => (
        <div className="stack-sm">
          <input className="input num" type="time" step={300} {...a11y} value={value} onChange={(e) => onChange(e.target.value)} style={{ maxWidth: 160 }} />
          <div className="chips" role="group" aria-label="Horários comuns">
            {COMMON_TIMES.map((t) => (
              <button key={t} type="button" className="chip" aria-pressed={value === t} onClick={() => onChange(t)}>{t}</button>
            ))}
          </div>
        </div>
      )}
    </Field>
  );
}

export function BlockPicker({ value, onChange, restrictions = [] }) {
  const blocks = useApi('/blocks');
  const active = (blocks.data ?? []).filter((b) => b.active || value.includes(b.id));
  const toggle = (id) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id]);
  const selectedConflicts = active
    .filter((b) => value.includes(b.id))
    .flatMap((b) => findRestrictionConflicts(restrictions, b.items).map((c) => ({ ...c, block_name: b.name })));

  return (
    <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
      <legend className="field-label">Treinos do dia <span className="opt">(opcional)</span></legend>
      {blocks.loading && !blocks.data ? <span className="muted small">Carregando treinos…</span> : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: '0 16px' }}>
          {active.map((b) => {
            const conflicts = findRestrictionConflicts(restrictions, b.items);
            const hasHigh = conflicts.some((c) => c.severity === 'alta');
            return (
              <label key={b.id} className="check">
                <input type="checkbox" checked={value.includes(b.id)} onChange={() => toggle(b.id)} />
                <span>
                  {b.name}
                  {value.includes(b.id) && value.length > 1 && <span className="muted small num"> · {value.indexOf(b.id) + 1}º</span>}
                  {conflicts.length > 0 && (
                    <span
                      className={`tag ${hasHigh ? 'tag-danger' : 'tag-warning'}`}
                      style={{ marginLeft: 6, height: 20, padding: '0 6px', fontSize: 11 }}
                      title={conflicts.map((c) => `${c.exercise_name}: ${c.title}`).join('; ')}
                    >
                      <AlertTriangle aria-hidden="true" />Conflito
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </div>
      )}
      {selectedConflicts.length > 0 && (
        <div className="notice notice-warning" role="alert" style={{ marginTop: 8 }}>
          <AlertTriangle aria-hidden="true" />
          <div className="grow">
            <strong>Exercício contraindicado selecionado:</strong>{' '}
            {selectedConflicts.map((c) => `${c.block_name} → ${c.exercise_name} (${c.title})`).join('; ')}.
          </div>
        </div>
      )}
      <span className="field-hint">A ordem de seleção é a ordem em que os treinos aparecem no atendimento.</span>
    </fieldset>
  );
}

/**
 * Cria ou edita uma programação recorrente (dia + horário + treinos).
 * Conflitos e horário cheio voltam do servidor como 409 e viram confirmação.
 */
export function ScheduleForm({ studentId, students, restrictions, initial, onSaved, onCancel }) {
  const { defaultDuration } = useSettings();
  const [v, setV] = useState({
    student_id: studentId ?? initial?.student_id ?? '',
    weekday: initial?.weekday ?? 1,
    start_time: initial?.start_time ?? '07:00',
    duration_min: initial?.duration_min ?? defaultDuration,
    block_ids: initial?.blocks?.map((b) => b.id) ?? [],
  });
  const selectedStudent = students?.find((s) => String(s.id) === String(v.student_id));
  const activeRestrictions = restrictions ?? selectedStudent?.active_restrictions ?? [];
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [capacity, setCapacity] = useState(null);
  const toast = useToast();
  const set = (k, val) => { setV((s) => ({ ...s, [k]: val })); setErrors((e) => ({ ...e, [k]: undefined, form: undefined })); };

  async function save(force = false) {
    const payload = { ...v, student_id: Number(v.student_id), weekday: Number(v.weekday), duration_min: Number(v.duration_min), force };
    const errs = validateScheduleEntry(payload);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const saved = initial?.id ? await api.put(`/schedules/${initial.id}`, payload) : await api.post('/schedules', payload);
      setCapacity(null);
      toast.success(initial?.id ? 'Programação atualizada.' : 'Dia de treino adicionado.');
      onSaved?.(saved);
    } catch (err) {
      if (err.code === 'CAPACITY') setCapacity(err);
      else setErrors({ ...err.fieldErrors, form: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack" noValidate onSubmit={(e) => { e.preventDefault(); save(false); }}>
      {errors.form && <div className="notice notice-danger" role="alert"><AlertTriangle aria-hidden="true" />{errors.form}</div>}
      {students && (
        <Field label="Aluno" error={errors.student_id}>
          {(a11y) => (
            <select className="select" {...a11y} value={v.student_id} onChange={(e) => set('student_id', e.target.value)}>
              <option value="">Escolha o aluno</option>
              {students.filter((s) => s.active).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
        </Field>
      )}
      <div className="form-grid">
        <Field label="Dia da semana" error={errors.weekday}>
          {(a11y) => (
            <select className="select" {...a11y} value={v.weekday} onChange={(e) => set('weekday', Number(e.target.value))}>
              {WEEK_ORDER.map((d) => <option key={d} value={d}>{WEEKDAYS[d]}</option>)}
            </select>
          )}
        </Field>
        <Field label="Duração (minutos)" error={errors.duration_min}>
          {(a11y) => <input className="input num" type="number" min={10} max={240} step={5} {...a11y} value={v.duration_min} onChange={(e) => set('duration_min', e.target.value)} />}
        </Field>
      </div>
      <TimeField value={v.start_time} onChange={(t) => set('start_time', t)} error={errors.start_time} />
      {activeRestrictions.length > 0 && (
        <div className="notice notice-warning" role="note">
          <AlertTriangle aria-hidden="true" />
          <div className="grow">
            <strong>Restrições ativas do aluno:</strong>{' '}
            {activeRestrictions.map((r) => `${r.region ? `${r.region} (` : ''}${r.title}${r.region ? ')' : ''}`).join(' · ')}
          </div>
        </div>
      )}
      <BlockPicker value={v.block_ids} onChange={(ids) => set('block_ids', ids)} restrictions={activeRestrictions} />
      <div className="form-actions">
        {onCancel && <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancelar</button>}
        <button className="btn btn-primary" disabled={busy}>{busy && <span className="spinner" aria-hidden="true" />}{initial?.id ? 'Salvar alterações' : 'Adicionar à programação'}</button>
      </div>
      <ConfirmDialog open={!!capacity} title="Horário cheio"
        message={<>
          <p>{capacity?.message}</p>
          {capacity?.data?.occupants?.length > 0 && <p className="muted">Já estão neste horário: {capacity.data.occupants.join(', ')}.</p>}
          <p>Deseja adicionar mesmo assim? O limite pode ser ajustado em Configurações.</p>
        </>}
        confirmLabel="Adicionar mesmo assim" busy={busy}
        onCancel={() => setCapacity(null)} onConfirm={() => save(true)} />
    </form>
  );
}
