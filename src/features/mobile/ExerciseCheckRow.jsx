// Linha de um exercício no atendimento: caixa de marcação (RF-19, CA-19.1), nome riscado quando feito
// (CA-19.2), parâmetros, última execução e avisos. O clique no nome também marca (rótulo ligado à caixa).
import { useId } from 'react';
import { Check, Pencil, ArrowLeftRight, AlertTriangle } from 'lucide-react';
import { Thumb } from '../../components/ui.jsx';
import { formatDateBR } from '../../../shared/domain/time.js';

/** Nome para o leitor de tela (T-08.3): exercício, séries por repetições, carga e descanso. */
function checkboxLabel(it) {
  const series = it.sets && it.reps ? `${it.sets} por ${it.reps}` : it.reps;
  return [it.exercise_name, series, it.load, it.rest].filter(Boolean).join(', ');
}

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

function LastExecution({ last }) {
  const detail = last.load
    ? `${last.load}${last.sets && last.reps ? ` · ${last.sets} × ${last.reps}` : ''}`
    : `${last.sets ?? '—'} × ${last.reps || '—'}`;
  return <div className="m-ex-last">Última ({formatDateBR(last.date).slice(0, 5)}): {detail}</div>;
}

function ConflictNote({ conflicts }) {
  const high = conflicts.some((c) => c.severity === 'alta');
  return (
    <div className={`m-ex-conflict ${high ? 'is-high' : ''}`} role="note">
      <AlertTriangle aria-hidden="true" />
      <span><strong>Contraindicado:</strong> {conflicts.map((c) => c.title).join(' · ')}</span>
    </div>
  );
}

export function ExerciseCheckRow({ it, index, disabled, canEdit, isEditing, conflicts = [], onToggle, onOpenEditor, children }) {
  const inputId = useId();
  return (
    <div className={`m-ex ${it.done ? 'is-done' : ''} ${disabled ? 'is-disabled' : ''}`}>
      <div className="m-ex-main">
        <label className="m-ex-check">
          <input
            id={inputId}
            type="checkbox"
            className="m-ex-input"
            checked={!!it.done}
            disabled={disabled}
            onChange={() => onToggle(it, index)}
            aria-label={checkboxLabel(it)}
          />
          <span className="m-ex-box" aria-hidden="true"><Check /></span>
        </label>
        <div className="m-ex-content">
          <label htmlFor={inputId} className="m-ex-head">
            <Thumb photo={it.photo} alt={`Aparelho: ${it.exercise_name}`} />
            <span className="m-ex-name">{it.exercise_name}</span>
          </label>
          <button
            type="button"
            className="m-ex-params-btn"
            disabled={!canEdit}
            onClick={() => onOpenEditor(it)}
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
          {it.last_execution && !it.done && <LastExecution last={it.last_execution} />}
          {it.notes && <div className="m-ex-notes">{it.notes}</div>}
          {conflicts.length > 0 && <ConflictNote conflicts={conflicts} />}
        </div>
      </div>
      {children}
    </div>
  );
}
