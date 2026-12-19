import { useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Pencil, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { useToast } from '../../components/Toast.jsx';
import { ConfirmDialog, Dialog, ErrorState, Field, Loading } from '../../components/ui.jsx';
import {
  ANAMNESIS_FIELD_TYPES,
  ANAMNESIS_SECTIONS,
  normalizeAnamnesisSchema,
  slugifyFieldKey,
  validateAnamnesisSchema,
} from '../../../shared/domain/health.js';

const TYPE_LABEL = Object.fromEntries(ANAMNESIS_FIELD_TYPES.map((t) => [t.value, t.label]));

const EMPTY_FIELD_DRAFT = {
  key: '',
  label: '',
  section: 'Personalizados',
  type: 'text',
  optionsText: '',
  placeholder: '',
  required: false,
  active: true,
  builtin: false,
};

function FieldEditorDialog({ open, initial, existingKeys, onClose, onSave }) {
  const [draft, setDraft] = useState(EMPTY_FIELD_DRAFT);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setDraft(initial ? {
      ...initial,
      optionsText: (initial.options ?? []).join('\n'),
    } : EMPTY_FIELD_DRAFT);
  }, [open, initial]);

  function submit(e) {
    e.preventDefault();
    const label = draft.label.trim();
    if (label.length < 2 || label.length > 120) {
      setError('Informe o título da pergunta (2 a 120 caracteres).');
      return;
    }
    const options = draft.type === 'select'
      ? draft.optionsText.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean)
      : [];
    if (draft.type === 'select' && options.length < 2) {
      setError('Informe pelo menos 2 opções separadas por vírgula ou quebra de linha.');
      return;
    }

    let key = draft.key;
    if (!key) {
      const base = `custom_${slugifyFieldKey(label)}`;
      key = base;
      let i = 2;
      while (existingKeys.has(key)) key = `${base}_${i++}`;
    }

    onSave({
      key,
      label,
      section: draft.section,
      type: draft.type,
      options,
      placeholder: draft.placeholder.trim(),
      required: draft.required,
      active: draft.active,
      builtin: draft.builtin,
    });
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={initial ? 'Editar campo da anamnese' : 'Novo campo na anamnese'}
    >
      <form className="stack" noValidate onSubmit={submit}>
        {error && <div className="notice notice-danger" role="alert">{error}</div>}
        <Field label="Pergunta ou nome do campo">
          {(a) => (
            <input
              {...a}
              className="input"
              maxLength={120}
              required
              placeholder="Ex.: Já praticou pilates?"
              value={draft.label}
              onChange={(e) => { setDraft((d) => ({ ...d, label: e.target.value })); setError(''); }}
            />
          )}
        </Field>
        <div className="form-grid">
          <Field label="Seção">
            {(a) => (
              <select
                {...a}
                className="select"
                value={draft.section}
                onChange={(e) => setDraft((d) => ({ ...d, section: e.target.value }))}
              >
                {ANAMNESIS_SECTIONS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            )}
          </Field>
          <Field label="Tipo de resposta">
            {(a) => (
              <select
                {...a}
                className="select"
                value={draft.type}
                onChange={(e) => setDraft((d) => ({ ...d, type: e.target.value }))}
              >
                {ANAMNESIS_FIELD_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
            )}
          </Field>
        </div>

        {draft.type === 'select' && (
          <Field label="Opções da lista" hint="Separe as opções por vírgula ou uma por linha (mínimo 2).">
            {(a) => (
              <textarea
                {...a}
                className="textarea"
                placeholder={'Opção 1\nOpção 2\nOpção 3'}
                value={draft.optionsText}
                onChange={(e) => { setDraft((d) => ({ ...d, optionsText: e.target.value })); setError(''); }}
              />
            )}
          </Field>
        )}

        {(draft.type === 'text' || draft.type === 'textarea' || draft.type === 'number') && (
          <Field label="Dica de preenchimento" optional>
            {(a) => (
              <input
                {...a}
                className="input"
                placeholder="Ex.: Quantas vezes por semana?"
                value={draft.placeholder}
                onChange={(e) => setDraft((d) => ({ ...d, placeholder: e.target.value }))}
              />
            )}
          </Field>
        )}

        <label className="check">
          <input
            type="checkbox"
            checked={draft.required}
            onChange={(e) => setDraft((d) => ({ ...d, required: e.target.checked }))}
          />
          <span>Preenchimento obrigatório para o aluno</span>
        </label>

        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn btn-primary">{initial ? 'Salvar campo' : 'Adicionar campo'}</button>
        </div>
      </form>
    </Dialog>
  );
}

export function AnamnesisSettings() {
  const schemaState = useApi('/anamnesis-schema');
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [modal, setModal] = useState(null); // null | 'new' | field object
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const schema = schemaState.data ? normalizeAnamnesisSchema(schemaState.data) : null;

  async function persistSchema(nextSchema, message) {
    const errs = validateAnamnesisSchema(nextSchema);
    const firstErr = Object.values(errs)[0];
    if (firstErr) {
      toast.error(firstErr);
      return false;
    }
    setBusy(true);
    try {
      const saved = await api.put('/anamnesis-schema', nextSchema);
      schemaState.setData(saved);
      toast.success(message);
      return true;
    } catch (e) {
      toast.error(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function restoreDefault() {
    setBusy(true);
    try {
      const saved = await api.post('/anamnesis-schema/reset');
      schemaState.setData(saved);
      setConfirmReset(false);
      toast.success('Modelo padrão de anamnese restaurado.');
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusy(false);
    }
  }

  function moveField(index, delta) {
    if (!schema) return;
    const fields = [...schema.fields];
    const target = index + delta;
    if (target < 0 || target >= fields.length) return;
    [fields[index], fields[target]] = [fields[target], fields[index]];
    persistSchema({ ...schema, fields }, 'Ordem dos campos atualizada.');
  }

  function toggleFieldProp(key, prop, msgTrue, msgFalse) {
    if (!schema) return;
    const fields = schema.fields.map((f) => (f.key === key ? { ...f, [prop]: !f[prop] } : f));
    const updated = fields.find((f) => f.key === key);
    persistSchema({ ...schema, fields }, updated[prop] ? msgTrue : msgFalse);
  }

  async function saveFieldModal(fieldData) {
    if (!schema) return;
    const exists = schema.fields.some((f) => f.key === fieldData.key);
    const fields = exists
      ? schema.fields.map((f) => (f.key === fieldData.key ? fieldData : f))
      : [...schema.fields, fieldData];
    const ok = await persistSchema(
      { ...schema, fields },
      exists ? `Campo "${fieldData.label}" atualizado.` : `Campo "${fieldData.label}" adicionado à anamnese.`,
    );
    if (ok) setModal(null);
  }

  async function removeCustomField() {
    if (!schema || !confirmDelete) return;
    const fields = schema.fields.filter((f) => f.key !== confirmDelete.key);
    const ok = await persistSchema({ ...schema, fields }, `Campo "${confirmDelete.label}" removido.`);
    if (ok) setConfirmDelete(null);
  }

  return (
    <section className="card" aria-labelledby="h-anamnesis-cfg">
      <div className="card-head">
        <div>
          <h2 id="h-anamnesis-cfg">Configurações de Anamnese</h2>
          <p className="small muted">Personalize quais perguntas aparecem na ficha do aluno e no link enviado via WhatsApp.</p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn btn-secondary btn-sm" disabled={busy || !schema} onClick={() => setConfirmReset(true)}>
            <RotateCcw aria-hidden="true" />Restaurar padrão
          </button>
          <button type="button" className="btn btn-primary btn-sm" disabled={busy || !schema} onClick={() => setModal('new')}>
            <Plus aria-hidden="true" />Adicionar campo
          </button>
        </div>
      </div>

      {schemaState.error ? (
        <div className="card-body"><ErrorState error={schemaState.error} onRetry={schemaState.reload} /></div>
      ) : !schema ? (
        <div className="card-body"><Loading rows={4} /></div>
      ) : (
        <>
          <div className="card-body" style={{ borderBottom: '1px solid var(--line)', paddingBottom: 14, paddingTop: 14 }}>
            <label className="check">
              <input
                type="checkbox"
                checked={schema.include_parq}
                disabled={busy}
                onChange={() => persistSchema(
                  { ...schema, include_parq: !schema.include_parq },
                  !schema.include_parq ? 'Questionário PAR-Q incluído na anamnese.' : 'Questionário PAR-Q ocultado da anamnese.',
                )}
              />
              <span>Incluir questionário PAR-Q (7 perguntas padrão de saúde)</span>
            </label>
          </div>

          <ul className="list">
            {schema.fields.map((f, idx) => (
              <li key={f.key} className={`list-row schema-field-row ${f.active ? '' : 'is-inactive'}`}>
                <div className="grow stack-sm" style={{ gap: 4 }}>
                  <div className="row" style={{ gap: 8 }}>
                    <span className="strong">{f.label}</span>
                    {!f.active && <span className="tag">Desativado</span>}
                    {f.required && <span className="tag tag-gold">Obrigatório</span>}
                  </div>
                  <div className="row" style={{ gap: 6 }}>
                    <span className="token">{f.section}</span>
                    <span className="token">{TYPE_LABEL[f.type] ?? f.type}</span>
                    {f.type === 'select' && f.options?.length > 0 && (
                      <span className="xs muted">({f.options.join(' · ')})</span>
                    )}
                  </div>
                </div>
                <div className="row" style={{ gap: 4, flexShrink: 0 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon btn-sm"
                    disabled={busy || idx === 0}
                    onClick={() => moveField(idx, -1)}
                    aria-label={`Subir ${f.label}`}
                  >
                    <ArrowUp />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon btn-sm"
                    disabled={busy || idx === schema.fields.length - 1}
                    onClick={() => moveField(idx, 1)}
                    aria-label={`Descer ${f.label}`}
                  >
                    <ArrowDown />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={busy}
                    onClick={() => toggleFieldProp(f.key, 'required', `"${f.label}" marcado como obrigatório.`, `"${f.label}" marcado como opcional.`)}
                  >
                    {f.required ? 'Tornar opcional' : 'Obrigatório'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={busy}
                    onClick={() => toggleFieldProp(f.key, 'active', `"${f.label}" reativado.`, `"${f.label}" desativado.`)}
                  >
                    {f.active ? 'Desativar' : 'Ativar'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon btn-sm"
                    disabled={busy}
                    onClick={() => setModal(f)}
                    aria-label={`Editar ${f.label}`}
                  >
                    <Pencil />
                  </button>
                  {!f.builtin && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon btn-sm"
                      disabled={busy}
                      onClick={() => setConfirmDelete(f)}
                      aria-label={`Excluir ${f.label}`}
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <FieldEditorDialog
        open={!!modal}
        initial={modal === 'new' ? null : modal}
        existingKeys={new Set(schema?.fields.map((f) => f.key) ?? [])}
        onClose={() => setModal(null)}
        onSave={saveFieldModal}
      />

      <ConfirmDialog
        open={!!confirmDelete}
        title="Excluir campo personalizado?"
        danger
        confirmLabel="Excluir campo"
        busy={busy}
        message={confirmDelete && (
          <p>Remover <strong>{confirmDelete.label}</strong> das próximas anamneses? Respostas já salvas continuam no cadastro dos alunos.</p>
        )}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={removeCustomField}
      />

      <ConfirmDialog
        open={confirmReset}
        title="Restaurar anamnese padrão?"
        confirmLabel="Restaurar padrão"
        busy={busy}
        message={<p>Os campos voltarão à configuração original do estúdio (incluindo PAR-Q e perguntas padrão).</p>}
        onCancel={() => setConfirmReset(false)}
        onConfirm={restoreDefault}
      />
    </section>
  );
}
