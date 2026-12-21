// Um treino do atendimento, em lista recolhível. Cada exercício tem a caixa de marcação (RF-19).
// O treino é realizado quando todos os exercícios estão marcados (RN-12): o selo mostra o andamento.
import { useRef, useState, useId } from 'react';
import { ChevronDown, AlertTriangle } from 'lucide-react';
import { api } from '../../lib/api.js';
import { newUid } from '../../lib/uid.js';
import { enqueueOp, removeOp, readQueue } from '../../lib/sync-outbox.js';
import { markOp, undoOp, optimisticMark } from '../../lib/offline-ops.js';
import { useToast } from '../../components/Toast.jsx';
import { ProgressTag } from '../../components/ProgressTag.jsx';
import { ExerciseCheckRow } from './ExerciseCheckRow.jsx';
import { ExerciseEditor } from './ExerciseEditor.jsx';

// Textos T-08.7 (falta registrada) e T-08.8 (treino sem exercícios), em textos-da-interface.md.
const FALTA_NOTE = 'Falta registrada: os exercícios ficam travados. Para marcar, mude para Presente.';
const EMPTY_NOTE = 'Este treino ainda não tem exercícios. Adicione no computador, em Treinos.';

/** Avisos de contraindicação agrupados pelo exercício. */
function conflictsByExercise(conflicts = []) {
  const byExercise = new Map();
  for (const c of conflicts) {
    byExercise.set(c.exercise_id, [...(byExercise.get(c.exercise_id) ?? []), c]);
  }
  return byExercise;
}

/** Ação do toque: desmarca a marcação existente, ou marca um exercício novo com uid novo. */
function requestToggle(appt, block, it, index, uid) {
  if (it.mark) return api.post(`/exercise-marks/${it.mark.uid}/undo`);
  // Treino marcado antes da troca de modelo (sem marcação por exercício): desmarca pela rota antiga.
  if (it.done) return api.put(`/appointments/${appt.id}/executions/items`, { block_id: block.id, item_id: it.id, done: false });
  return api.post(`/appointments/${appt.id}/exercise-marks`, {
    uid,
    block_id: block.id,
    position: index,
    exercise_id: it.exercise_id,
  });
}

export function BlockAccordion({ block, appt, defaultOpen, onChange }) {
  const [open, setOpen] = useState(defaultOpen);
  const [busyIds, setBusyIds] = useState(() => new Set());
  const [editingId, setEditingId] = useState(null);
  const [exercisesList, setExercisesList] = useState(null);
  const seqRef = useRef(0);
  const toast = useToast();
  const panelId = useId();

  const progress = block.progress;
  const falta = appt.attendance === 'falta';
  const hasConflicts = (block.conflicts?.length ?? 0) > 0;
  const conflictsOf = conflictsByExercise(block.conflicts);

  function setBusy(itemId, busy) {
    setBusyIds((prev) => {
      const next = new Set(prev);
      if (busy) next.add(itemId); else next.delete(itemId);
      return next;
    });
  }

  /** Anúncio ao leitor (T-08.4) e avisos de treino concluído ou voltou para em andamento (T-08.5, T-08.6). */
  function announceChange(it, updated, before) {
    const now = updated.blocks?.find((b) => b.id === block.id)?.progress;
    if (!now) return;
    const verb = it.done ? 'desmarcado' : 'feito';
    toast.announce(`${it.exercise_name} ${verb}. ${now.done} de ${now.total} exercícios.`);
    if (now.complete && !before.complete) toast.success(`Treino ${block.name} concluído.`);
    if (!now.complete && before.complete) toast.success(`Treino ${block.name} voltou para em andamento.`);
  }

  async function toggleItem(it, index) {
    const seq = ++seqRef.current;
    setBusy(it.id, true);
    // ADR-0002 §1: a operação entra na fila antes do ✓. Sem internet, ela fica lá e o laço envia depois.
    const now = new Date();
    const uid = it.mark ? null : newUid();
    const legacy = it.done && !it.mark;
    const queued = legacy ? null : it.mark ? undoOp(it.mark, { uid: newUid(), now }) : markOp(appt, block, it, index, { uid, now });
    if (queued) enqueueOp(queued);
    // Marcação criada offline e ainda não enviada: o servidor não a conhece, então desmarcar só na fila.
    const localOnly = !!it.mark && readQueue().some((op) => op.kind === 'exercise_mark.set' && op.payload.mark_uid === it.mark.uid);
    try {
      const updated = localOnly ? null : await requestToggle(appt, block, it, index, uid);
      if (queued) removeOp(queued.op_uid);
      if (updated) {
        if (seq === seqRef.current) onChange(updated);
        announceChange(it, updated, progress);
      }
    } catch (e) {
      if (queued && (localOnly || e.status === 0)) {
        if (seq === seqRef.current) onChange(optimisticMark(appt, block.id, index, it.mark ? null : { uid, done_at: now.toISOString() }));
        toast.announce('Marcação salva no celular. Envia sozinha quando tiver internet.');
      } else {
        if (queued) removeOp(queued.op_uid);
        toast.error(e.message);
      }
    } finally {
      setBusy(it.id, false);
    }
  }

  function openEditor(it) {
    if (editingId === it.id) {
      setEditingId(null);
      return;
    }
    setEditingId(it.id);
    if (exercisesList === null) {
      api.get('/exercises')
        .then((res) => setExercisesList(res?.items ?? []))
        .catch(() => setExercisesList([]));
    }
  }

  return (
    <div className={`m-block ${progress.complete ? 'done' : progress.done > 0 ? 'partial' : ''}`}>
      <button type="button" className="m-block-head" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(!open)}>
        <div className="grow">
          <div className="strong" style={{ fontSize: 'var(--fs-base)' }}>{block.name}</div>
          <div className="small muted">{block.items.length} exercício(s)</div>
        </div>
        {hasConflicts && (
          <span
            className={`tag ${block.conflicts.some((c) => c.severity === 'alta') ? 'tag-danger' : 'tag-warning'}`}
            title="Contém exercício contraindicado"
          >
            <AlertTriangle aria-hidden="true" />Alerta
          </span>
        )}
        <ProgressTag blocks={[block]} />
        <ChevronDown className="chev" aria-hidden="true" />
      </button>
      {open && (
        <div id={panelId}>
          {block.notes && <p className="small muted" style={{ padding: '0 16px 12px' }}>{block.notes}</p>}
          {block.items.length === 0 && <p className="small muted" style={{ padding: '0 16px 12px' }}>{EMPTY_NOTE}</p>}
          {block.items.map((it, index) => {
            const canEdit = !it.done && !falta;
            const isEditing = canEdit && editingId === it.id;
            return (
              <ExerciseCheckRow
                key={it.id}
                it={it}
                index={index}
                disabled={busyIds.has(it.id) || falta}
                canEdit={canEdit}
                isEditing={isEditing}
                conflicts={conflictsOf.get(it.exercise_id) ?? []}
                onToggle={toggleItem}
                onOpenEditor={openEditor}
              >
                {isEditing && (
                  <ExerciseEditor
                    appt={appt}
                    block={block}
                    it={it}
                    exercisesList={exercisesList}
                    onSaved={(updated) => { onChange(updated); setEditingId(null); }}
                    onClose={() => setEditingId(null)}
                  />
                )}
              </ExerciseCheckRow>
            );
          })}
          {falta && (
            <div className="m-block-foot">
              <p className="xs muted" style={{ textAlign: 'center' }}>{FALTA_NOTE}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
