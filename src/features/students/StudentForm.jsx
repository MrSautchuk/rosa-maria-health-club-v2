import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Send } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useToast } from '../../components/Toast.jsx';
import { Field, PageHeader } from '../../components/ui.jsx';
import { validateStudent } from '../../../shared/domain/validation.js';
import { toISODate } from '../../../shared/domain/time.js';

/**
 * Campos do cadastro definidos em uma lista: para incluir um campo novo
 * (validado com a Rosa Maria), basta acrescentá-lo aqui e, se for o caso,
 * guardá-lo em "extra" no servidor — sem refazer a tela.
 */
export const STUDENT_FIELDS = [
  { name: 'name', label: 'Nome completo', type: 'text', required: true, autoComplete: 'off' },
  { name: 'phone', label: 'Telefone', type: 'tel', optional: true, hint: 'Ex.: (11) 98765-4321', autoComplete: 'off' },
  { name: 'birth_date', label: 'Data de nascimento', type: 'date', optional: true, hint: 'Usada para calcular a idade e os aniversários.' },
  { name: 'notes', label: 'Observações', type: 'textarea', optional: true, hint: 'Restrições, preferências ou lembretes.' },
];

/** Data de hoje é lida na hora de desenhar, para o campo não ficar com o dia de ontem se a tela ficar aberta à noite. */
function maxDoCampo(tipo) {
  return tipo === 'date' ? toISODate() : undefined;
}

export function StudentFields({ values, errors, onChange }) {
  return (
    <div className="stack">
      {STUDENT_FIELDS.map((f) => (
        <Field key={f.name} label={f.label} optional={f.optional} hint={f.hint} error={errors[f.name]}>
          {(a11y) => (f.type === 'textarea'
            ? <textarea className="textarea" {...a11y} value={values[f.name] ?? ''} onChange={(e) => onChange(f.name, e.target.value)} />
            : <input className="input" {...a11y} type={f.type} value={values[f.name] ?? ''} required={f.required}
                max={maxDoCampo(f.type)} autoComplete={f.autoComplete} onChange={(e) => onChange(f.name, e.target.value)} />)}
        </Field>
      ))}
    </div>
  );
}

/** Formulário reaproveitado para criar e editar. */
export function StudentForm({ initial = {}, submitLabel, onSubmit, onCancel, secondarySubmit }) {
  const [values, setValues] = useState({ name: '', phone: '', notes: '', birth_date: '', ...initial });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function runSubmit(handler) {
    const errs = validateStudent(values);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      // Campo de data limpo vira null: o servidor apaga a data de nascimento (T-37).
      await handler({ ...values, birth_date: values.birth_date || null });
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => { e.preventDefault(); runSubmit(onSubmit); }} noValidate className="stack">
      <StudentFields values={values} errors={errors}
        onChange={(k, v) => { setValues((s) => ({ ...s, [k]: v })); if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined })); }} />
      <div className="form-actions">
        {onCancel && <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>Cancelar</button>}
        {secondarySubmit && (
          <button
            type="button"
            className="btn btn-secondary"
            disabled={busy}
            onClick={() => runSubmit(secondarySubmit.onSubmit)}
          >
            {secondarySubmit.icon}
            {secondarySubmit.label}
          </button>
        )}
        <button className="btn btn-primary" disabled={busy}>{busy && <span className="spinner" aria-hidden="true" />}{submitLabel}</button>
      </div>
    </form>
  );
}

export function StudentNew() {
  const navigate = useNavigate();
  const toast = useToast();
  return (
    <>
      <PageHeader title="Novo aluno" eyebrow="Matrículas" back={{ to: '/alunos', label: 'Alunos' }}
        subtitle="Depois de salvar, você poderá montar a programação semanal ou enviar a anamnese pelo WhatsApp." />
      <div className="card card-pad" style={{ maxWidth: 640 }}>
        <StudentForm
          submitLabel="Salvar aluno"
          onCancel={() => navigate('/alunos')}
          secondarySubmit={{
            label: 'Anamnese do aluno',
            icon: <Send aria-hidden="true" />,
            onSubmit: async (v) => {
              const s = await api.post('/students', v);
              toast.success('Aluno cadastrado. Envie o link da anamnese.');
              navigate(`/alunos/${s.id}?aba=saude&enviarAnamnese=1`);
            },
          }}
          onSubmit={async (v) => {
            const s = await api.post('/students', v);
            toast.success('Aluno cadastrado.');
            navigate(`/alunos/${s.id}?aba=programacao`);
          }}
        />
      </div>
    </>
  );
}
