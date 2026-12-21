// Ajuste do exercício só para este atendimento (séries, repetições, carga, descanso e substituto).
// Não altera o treino compartilhado (RN-E4/RN-E5). Vive dentro da linha do exercício.
import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useToast } from '../../components/Toast.jsx';

/** Exercícios que aparecem no seletor: os ativos, mais o próprio exercício e o original se não estiverem na lista. */
function exerciseOptions(it, exercisesList) {
  const byId = new Map((exercisesList ?? []).filter((ex) => ex.active).map((ex) => [ex.id, ex]));
  const addIfMissing = (ex) => {
    if (ex?.exercise_id && !byId.has(ex.exercise_id)) {
      byId.set(ex.exercise_id, { id: ex.exercise_id, name: ex.exercise_name, category: ex.category ?? '' });
    }
  };
  addIfMissing({ exercise_id: it.exercise_id, exercise_name: it.exercise_name, category: it.category });
  addIfMissing(it.prescribed_exercise);
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

/** Separa os exercícios da mesma categoria do original (a lista fica mais fácil de escolher). */
function splitByCategory(options, category) {
  if (!category) return { same: [], other: options };
  return {
    same: options.filter((ex) => ex.category === category),
    other: options.filter((ex) => ex.category !== category),
  };
}

function ExerciseSelect({ value, onChange, disabled, it, options, category }) {
  const { same, other } = splitByCategory(options, category);
  const optionLabel = (ex) => (ex.id === it.prescribed_exercise?.exercise_id ? `${ex.name} (original)` : ex.name);
  const renderOption = (ex) => <option key={ex.id} value={String(ex.id)}>{optionLabel(ex)}</option>;
  return (
    <label className="field">
      <span className="field-label">Exercício (só nesta aula)</span>
      <select className="select input-sm" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)}>
        {same.length > 0 ? (
          <>
            <optgroup label="Mesma categoria">{same.map(renderOption)}</optgroup>
            {other.length > 0 && <optgroup label="Outros exercícios">{other.map(renderOption)}</optgroup>}
          </>
        ) : options.map(renderOption)}
      </select>
    </label>
  );
}

function NumberField({ label, value, disabled, onChange }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input type="number" className="input input-sm" min="1" max="20" inputMode="numeric" required
        value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function TextField({ label, value, disabled, onChange, placeholder, required = false }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input type="text" className="input input-sm" maxLength={40} required={required} placeholder={placeholder}
        value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function ExerciseEditor({ appt, block, it, exercisesList, onSaved, onClose }) {
  const [draft, setDraft] = useState(() => ({
    exercise_id: String(it.exercise_id),
    sets: String(it.sets ?? ''),
    reps: it.reps ?? '',
    load: it.load ?? '',
    rest: it.rest ?? '',
  }));
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const options = exerciseOptions(it, exercisesList);
  const category = (it.prescribed_exercise?.category ?? it.category ?? '').trim();
  const set = (field) => (value) => setDraft((d) => ({ ...d, [field]: value }));

  async function save(values, successMsg) {
    setSaving(true);
    try {
      const updated = await api.put(`/appointments/${appt.id}/executions/items/adjust`, {
        block_id: block.id,
        item_id: it.id,
        exercise_id: values.exercise_id ? Number(values.exercise_id) : undefined,
        sets: values.sets,
        reps: values.reps,
        load: values.load,
        rest: values.rest,
      });
      onSaved(updated);
      toast.success(successMsg);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  }

  function restorePrescribed() {
    if (!it.prescribed) return;
    save({ ...it.prescribed, exercise_id: it.prescribed_exercise?.exercise_id ?? it.exercise_id }, 'Valores padrão restaurados.');
  }

  return (
    <form
      className="m-ex-editor"
      onSubmit={(e) => { e.preventDefault(); save(draft, 'Ajuste salvo para este atendimento.'); }}
      onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}
    >
      <ExerciseSelect value={draft.exercise_id} onChange={set('exercise_id')} disabled={saving}
        it={it} options={options} category={category} />
      <div className="m-ex-editor-grid">
        <NumberField label="Séries" value={draft.sets} disabled={saving} onChange={set('sets')} />
        <TextField label="Repetições" value={draft.reps} disabled={saving} onChange={set('reps')}
          placeholder="Ex.: 10 ou 40 s" required />
        <TextField label="Carga" value={draft.load} disabled={saving} onChange={set('load')} placeholder="Ex.: 24 kg" />
        <TextField label="Descanso" value={draft.rest} disabled={saving} onChange={set('rest')} placeholder="Ex.: 60 s" />
      </div>
      <div className="m-ex-editor-actions">
        {it.adjusted && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={restorePrescribed} disabled={saving} style={{ marginRight: 'auto' }}>
            <RotateCcw aria-hidden="true" />Padrão
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} disabled={saving}>Cancelar</button>
        <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>{saving ? 'Salvando…' : 'Salvar'}</button>
      </div>
    </form>
  );
}
