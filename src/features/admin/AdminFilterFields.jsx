// Campos de filtro compartilhados por Erros e Auditoria: pessoa (nome de usuário exato) e período De/Até.
import { Field } from '../../components/ui.jsx';

export function PersonField({ users, value, onChange }) {
  return (
    <Field label="Pessoa">
      {(a) => (
        <select {...a} className="select" value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">Todas as pessoas</option>
          {users.map((user) => <option key={user.id} value={user.username}>{user.username}</option>)}
        </select>
      )}
    </Field>
  );
}

/** Período: "De" e "Até" em data (AAAA-MM-DD). O erro de ordem aparece junto do campo Até. */
export function DateRangeFields({ draft, onField, error }) {
  return (
    <>
      <Field label="De">
        {(a) => <input {...a} className="input num" type="date" value={draft.from} onChange={(e) => onField('from', e.target.value)} />}
      </Field>
      <Field label="Até" error={error ?? undefined}>
        {(a) => <input {...a} className="input num" type="date" value={draft.to} onChange={(e) => onField('to', e.target.value)} />}
      </Field>
    </>
  );
}
