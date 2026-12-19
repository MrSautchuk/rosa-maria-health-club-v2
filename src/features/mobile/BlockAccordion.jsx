import { useId, useRef, useState } from 'react';
import { ChevronDown, Check, CircleDashed, Pencil, RotateCcw, AlertTriangle, ArrowLeftRight } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useToast } from '../../components/Toast.jsx';
import { Thumb } from '../../components/ui.jsx';
import { formatDateBR, formatTime, minutesOfDay } from '../../../shared/domain/time.js';

function Params({ it, editable }) {
  const cls = `token${it.adjusted ? ' is-adjusted' : ''}`;
  return (
    <div className="m-ex-params">
      <span className={`${cls} num`}>{it.sets} × {it.reps}</span>
      {it.load && <span className={cls}>Carga <b>{it.load}</b></span>}
      {it.rest && <span className={cls}>Descanso <b>{it.rest}</b></span>}
      {editable && <span className="token token-edit" aria-hidden="true"><Pencil size={12} /></span>}
    </div>
  );
}

export function BlockAccordion({ block, appt, defaultOpen, onChange }) {
  const [open, setOpen] = useState(defaultOpen);
  const [busyIds, setBusyIds] = useState(() => new Set());
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({ exercise_id: '', sets: '', reps: '', load: '', rest: '' });
  const [exercisesList, setExercisesList] = useState(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const seqRef = useRef(0);
  const toast = useToast();
  const panelId = useId();

  const totalCount = block.items.length;
  const doneCount = block.done_count ?? block.items.filter((it) => it.done).length;
  const isComplete = !!block.execution || (totalCount > 0 && doneCount === totalCount);
  const isPartial = !isComplete && doneCount > 0;
  const doneAt = block.execution ? formatTime(minutesOfDay(new Date(block.execution.done_at))) : null;
  const conflictsByExId = new Map();
  for (const c of block.conflicts ?? []) {
    const list = conflictsByExId.get(c.exercise_id) ?? [];
    list.push(c);
    conflictsByExId.set(c.exercise_id, list);
  }
  const hasConflicts = (block.conflicts?.length ?? 0) > 0;

  async function toggleItem(it) {
    if (!it.done && editingId === it.id) setEditingId(null);
    const seq = ++seqRef.current;
    setBusyIds((prev) => new Set(prev).add(it.id));
    try {
      const updated = await api.put(`/appointments/${appt.id}/executions/items`, {
        block_id: block.id,
        item_id: it.id,
        done: !it.done,
      });
      if (seq === seqRef.current) onChange(updated);
      const updatedBlock = updated.blocks?.find((b) => b.id === block.id);
      if (!isComplete && updatedBlock?.execution) {
        toast.success(`${block.name}: concluído!`);
      }
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(it.id);
        return next;
      });
    }
  }

  function openEditor(it) {
    if (editingId === it.id) {
      setEditingId(null);
      return;
    }
    setEditingId(it.id);
    setDraft({
      exercise_id: String(it.exercise_id),
      sets: String(it.sets ?? ''),
      reps: it.reps ?? '',
      load: it.load ?? '',
      rest: it.rest ?? '',
    });
    if (exercisesList === null) {
      api.get('/exercises')
        .then((res) => setExercisesList(res?.items ?? []))
        .catch(() => setExercisesList([]));
    }
  }

  function closeEditor() {
    setEditingId(null);
  }

  async function submitAdjustment(it, values, successMsg) {
    setSavingEdit(true);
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
      onChange(updated);
      setEditingId(null);
      toast.success(successMsg);
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSavingEdit(false);
    }
  }

  function saveAdjust(e, it) {
    e.preventDefault();
    submitAdjustment(it, draft, 'Ajuste salvo para este atendimento.');
  }

  function restorePrescribed(it) {
    if (!it.prescribed) return;
    submitAdjustment(it, {
      ...it.prescribed,
      exercise_id: it.prescribed_exercise?.exercise_id ?? it.exercise_id,
    }, 'Valores padrão restaurados.');
  }

  return (
    <div className={`m-block ${isComplete ? 'done' : isPartial ? 'partial' : ''}`}>
      <button type="button" className="m-block-head" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
        <div className="grow">
          <div className="strong" style={{ fontSize: 'var(--fs-base)' }}>{block.name}</div>
          <div className="small muted">
            {doneCount > 0 ? `${doneCount} de ${totalCount} concluído(s)` : `${totalCount} exercício(s)`}
          </div>
        </div>
        {hasConflicts && (
          <span
            className={`tag ${block.conflicts.some((c) => c.severity === 'alta') ? 'tag-danger' : 'tag-warning'}`}
            title="Contém exercício contraindicado"
          >
            <AlertTriangle aria-hidden="true" />Alerta
          </span>
        )}
        {isComplete
          ? <span className="tag tag-success"><Check aria-hidden="true" />Realizado{doneAt ? ` ${doneAt}` : ''}</span>
          : isPartial
            ? <span className="tag tag-gold num">{doneCount}/{totalCount}</span>
            : <span className="tag tag-outline"><CircleDashed aria-hidden="true" />Pendente</span>}
        <ChevronDown className="chev" aria-hidden="true" />
      </button>
      {open && (
        <div id={panelId}>
          {block.notes && <p className="small muted" style={{ padding: '0 16px 12px' }}>{block.notes}</p>}
          {block.items.map((it) => {
            const disabled = busyIds.has(it.id) || appt.attendance === 'falta';
            const canEdit = !it.done && appt.attendance !== 'falta';
            const isEditing = canEdit && editingId === it.id;
            return (
              <div key={it.id} className={`m-ex ${it.done ? 'is-done' : ''} ${disabled ? 'is-disabled' : ''}`}>
                <div className="m-ex-main">
                  <label className="m-ex-check">
                    <input
                      type="checkbox"
                      className="m-ex-input"
                      checked={!!it.done}
                      disabled={disabled}
                      onChange={() => toggleItem(it)}
                      aria-label={`Marcar ${it.exercise_name} como concluído`}
                    />
                    <span className="m-ex-box" aria-hidden="true"><Check /></span>
                  </label>
                  <div className="m-ex-content">
                    <button
                      type="button"
                      className="m-ex-head"
                      disabled={disabled}
                      onClick={() => toggleItem(it)}
                      aria-pressed={!!it.done}
                    >
                      <Thumb photo={it.photo} alt={`Aparelho: ${it.exercise_name}`} />
                      <span className="m-ex-name">{it.exercise_name}</span>
                    </button>
                    <button
                      type="button"
                      className="m-ex-params-btn"
                      disabled={!canEdit}
                      onClick={() => openEditor(it)}
                      aria-expanded={isEditing}
                      aria-label={`Ajustar exercício, séries, repetições, carga e descanso de ${it.exercise_name}`}
                    >
                      <Params it={it} editable={canEdit} />
                    </button>
                    {it.substituted && it.prescribed_exercise?.exercise_name && (
                      <div className="m-ex-sub">
                        <ArrowLeftRight aria-hidden="true" />
                        <span>Substituído · original: {it.prescribed_exercise.exercise_name}</span>
                      </div>
                    )}
                    {it.last_execution && !it.done && (
                      <div className="m-ex-last">
                        Última ({formatDateBR(it.last_execution.date).slice(0, 5)}):{' '}
                        {it.last_execution.load
                          ? `${it.last_execution.load}${it.last_execution.sets && it.last_execution.reps ? ` · ${it.last_execution.sets} × ${it.last_execution.reps}` : ''}`
                          : `${it.last_execution.sets ?? '—'} × ${it.last_execution.reps || '—'}`}
                      </div>
                    )}
                    {it.notes && <div className="m-ex-notes">{it.notes}</div>}
                    {conflictsByExId.has(it.exercise_id) && (
                      <div
                        className={`m-ex-conflict ${conflictsByExId.get(it.exercise_id).some((c) => c.severity === 'alta') ? 'is-high' : ''}`}
                        role="note"
                      >
                        <AlertTriangle aria-hidden="true" />
                        <span>
                          <strong>Contraindicado:</strong> {conflictsByExId.get(it.exercise_id).map((c) => c.title).join(' · ')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {isEditing && (() => {
                  const baseList = (exercisesList ?? []).filter((ex) => ex.active);
                  const byId = new Map(baseList.map((ex) => [ex.id, ex]));
                  if (!byId.has(it.exercise_id)) {
                    byId.set(it.exercise_id, { id: it.exercise_id, name: it.exercise_name, category: it.category ?? '' });
                  }
                  if (it.prescribed_exercise?.exercise_id && !byId.has(it.prescribed_exercise.exercise_id)) {
                    byId.set(it.prescribed_exercise.exercise_id, {
                      id: it.prescribed_exercise.exercise_id,
                      name: it.prescribed_exercise.exercise_name,
                      category: it.prescribed_exercise.category ?? '',
                    });
                  }
                  const allOptions = [...byId.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
                  const origCategory = (it.prescribed_exercise?.category ?? it.category ?? '').trim();
                  const sameCategory = origCategory ? allOptions.filter((ex) => ex.category === origCategory) : [];
                  const otherExercises = origCategory ? allOptions.filter((ex) => ex.category !== origCategory) : allOptions;

                  return (
                  <form
                    className="m-ex-editor"
                    onSubmit={(e) => saveAdjust(e, it)}
                    onKeyDown={(e) => { if (e.key === 'Escape') closeEditor(); }}
                  >
                    <label className="field">
                      <span className="field-label">Exercício (só nesta aula)</span>
                      <select
                        className="select input-sm"
                        value={draft.exercise_id}
                        disabled={savingEdit}
                        onChange={(e) => setDraft((d) => ({ ...d, exercise_id: e.target.value }))}
                      >
                        {sameCategory.length > 0 ? (
                          <>
                            <optgroup label="Mesma categoria">
                              {sameCategory.map((ex) => (
                                <option key={ex.id} value={String(ex.id)}>
                                  {ex.id === it.prescribed_exercise?.exercise_id ? `${ex.name} (original)` : ex.name}
                                </option>
                              ))}
                            </optgroup>
                            {otherExercises.length > 0 && (
                              <optgroup label="Outros exercícios">
                                {otherExercises.map((ex) => (
                                  <option key={ex.id} value={String(ex.id)}>{ex.name}</option>
                                ))}
                              </optgroup>
                            )}
                          </>
                        ) : (
                          allOptions.map((ex) => (
                            <option key={ex.id} value={String(ex.id)}>
                              {ex.id === it.prescribed_exercise?.exercise_id ? `${ex.name} (original)` : ex.name}
                            </option>
                          ))
                        )}
                      </select>
                    </label>
                    <div className="m-ex-editor-grid">
                      <label className="field">
                        <span className="field-label">Séries</span>
                        <input
                          type="number"
                          className="input input-sm"
                          min="1"
                          max="20"
                          inputMode="numeric"
                          required
                          value={draft.sets}
                          disabled={savingEdit}
                          onChange={(e) => setDraft((d) => ({ ...d, sets: e.target.value }))}
                        />
                      </label>
                      <label className="field">
                        <span className="field-label">Repetições</span>
                        <input
                          type="text"
                          className="input input-sm"
                          maxLength={40}
                          required
                          placeholder="Ex.: 10 ou 40 s"
                          value={draft.reps}
                          disabled={savingEdit}
                          onChange={(e) => setDraft((d) => ({ ...d, reps: e.target.value }))}
                        />
                      </label>
                      <label className="field">
                        <span className="field-label">Carga</span>
                        <input
                          type="text"
                          className="input input-sm"
                          maxLength={40}
                          placeholder="Ex.: 24 kg"
                          value={draft.load}
                          disabled={savingEdit}
                          onChange={(e) => setDraft((d) => ({ ...d, load: e.target.value }))}
                        />
                      </label>
                      <label className="field">
                        <span className="field-label">Descanso</span>
                        <input
                          type="text"
                          className="input input-sm"
                          maxLength={40}
                          placeholder="Ex.: 60 s"
                          value={draft.rest}
                          disabled={savingEdit}
                          onChange={(e) => setDraft((d) => ({ ...d, rest: e.target.value }))}
                        />
                      </label>
                    </div>
                    <div className="m-ex-editor-actions">
                      {it.adjusted && (
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => restorePrescribed(it)}
                          disabled={savingEdit}
                          style={{ marginRight: 'auto' }}
                        >
                          <RotateCcw aria-hidden="true" />Padrão
                        </button>
                      )}
                      <button type="button" className="btn btn-ghost btn-sm" onClick={closeEditor} disabled={savingEdit}>
                        Cancelar
                      </button>
                      <button type="submit" className="btn btn-primary btn-sm" disabled={savingEdit}>
                        {savingEdit ? 'Salvando…' : 'Salvar'}
                      </button>
                    </div>
                  </form>
                  );
                })()}
              </div>
            );
          })}
          {appt.attendance === 'falta' && (
            <div className="m-block-foot">
              <p className="xs muted" style={{ textAlign: 'center' }}>
                Aluno com falta neste atendimento. Corrija a presença para marcar ou ajustar os exercícios.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
