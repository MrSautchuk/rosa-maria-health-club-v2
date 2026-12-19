import { Field } from './ui.jsx';
import { ANAMNESIS_SECTIONS } from '../../shared/domain/health.js';

function renderInput(field, value, onChange, a11y, disabled) {
  if (field.type === 'textarea') {
    return (
      <textarea
        {...a11y}
        className="textarea"
        placeholder={field.placeholder || undefined}
        value={value ?? ''}
        disabled={disabled}
        onChange={(e) => onChange(field.key, e.target.value)}
      />
    );
  }
  if (field.type === 'date') {
    return (
      <input
        {...a11y}
        className="input num"
        type="date"
        value={value ?? ''}
        disabled={disabled}
        onChange={(e) => onChange(field.key, e.target.value)}
      />
    );
  }
  if (field.type === 'number') {
    return (
      <input
        {...a11y}
        className="input num"
        type="number"
        step="any"
        placeholder={field.placeholder || undefined}
        value={value ?? ''}
        disabled={disabled}
        onChange={(e) => onChange(field.key, e.target.value)}
      />
    );
  }
  if (field.type === 'select') {
    return (
      <select
        {...a11y}
        className="select"
        value={value ?? ''}
        disabled={disabled}
        onChange={(e) => onChange(field.key, e.target.value)}
      >
        <option value="">Selecione…</option>
        {(field.options ?? []).map((opt) => (
          <option key={opt} value={opt}>{opt}</option>
        ))}
      </select>
    );
  }
  if (field.type === 'yes_no') {
    return (
      <div className="segmented segmented-full" role="group" aria-label={field.label}>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={value === false}
          onClick={() => onChange(field.key, false)}
        >
          Não
        </button>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={value === true}
          onClick={() => onChange(field.key, true)}
        >
          Sim
        </button>
      </div>
    );
  }
  return (
    <input
      {...a11y}
      className="input"
      type="text"
      placeholder={field.placeholder || undefined}
      value={value ?? ''}
      disabled={disabled}
      onChange={(e) => onChange(field.key, e.target.value)}
    />
  );
}

/** Renderiza campos configuráveis de anamnese agrupados por seção. */
export function AnamnesisFields({
  fields = [],
  answers = {},
  errors = {},
  onChange,
  disabled = false,
  showInactiveBadge = false,
}) {
  if (!fields.length) return null;

  const grouped = new Map();
  for (const s of ANAMNESIS_SECTIONS) grouped.set(s, []);
  for (const field of fields) {
    const sec = grouped.has(field.section) ? field.section : 'Personalizados';
    grouped.get(sec).push(field);
  }

  return (
    <div className="stack">
      {[...grouped.entries()]
        .filter(([, list]) => list.length > 0)
        .map(([sectionName, list]) => (
          <div key={sectionName} className="anamnesis-section-block stack-sm">
            <h3 className="eyebrow">{sectionName}</h3>
            <div className="form-grid">
              {list.map((field) => {
                const label = showInactiveBadge && !field.active
                  ? `${field.label} (desativado)`
                  : field.label;
                return (
                  <Field
                    key={field.key}
                    label={label}
                    optional={!field.required}
                    error={errors[`answers.${field.key}`]}
                    className={field.type === 'textarea' ? 'field-span-2' : ''}
                  >
                    {(a11y) => renderInput(field, answers[field.key], onChange, a11y, disabled)}
                  </Field>
                );
              })}
            </div>
          </div>
        ))}
    </div>
  );
}
