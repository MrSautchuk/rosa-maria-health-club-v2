import { useEffect, useState } from 'react';
import { AlertTriangle, Check, Pencil, Plus, RotateCcw, Send, ShieldAlert, Trash2 } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { useSettings } from '../../lib/settings.jsx';
import { useToast } from '../../components/Toast.jsx';
import { AnamnesisFields } from '../../components/AnamnesisFields.jsx';
import { ConfirmDialog, Dialog, EmptyState, Field, Loading } from '../../components/ui.jsx';
import {
  DEFAULT_ANAMNESIS_VALIDITY_MONTHS,
  PARQ_QUESTIONS,
  RESTRICTION_REGIONS,
  SEVERITY_LABEL,
  computeAnamnesisRenewal,
  normalizeAnamnesis,
  normalizeAnamnesisSchema,
  parqPositiveCount,
  validateAnamnesis,
  validateRestriction,
} from '../../../shared/domain/health.js';
import { formatDateBR, formatDateTimeBR, toISODate } from '../../../shared/domain/time.js';

const EMPTY_RESTRICTION = {
  title: '',
  region: '',
  severity: 'atencao',
  notes: '',
  contraindicated_exercise_ids: [],
};

function RestrictionDialog({ open, studentId, initial, onClose, onSaved }) {
  const exercises = useApi(open ? '/exercises' : null);
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_RESTRICTION);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [filterText, setFilterText] = useState('');

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setFilterText('');
    setForm(initial ? {
      title: initial.title ?? '',
      region: initial.region ?? '',
      severity: initial.severity ?? 'atencao',
      notes: initial.notes ?? '',
      contraindicated_exercise_ids: initial.contraindicated_exercise_ids ?? [],
    } : EMPTY_RESTRICTION);
  }, [open, initial]);

  const selectedSet = new Set(form.contraindicated_exercise_ids);
  const term = filterText.trim().toLocaleLowerCase('pt-BR');
  const available = (exercises.data?.items ?? [])
    .filter((e) => (e.active || selectedSet.has(e.id)) && (!term || e.name.toLocaleLowerCase('pt-BR').includes(term)));
  const grouped = available.reduce((acc, e) => {
    (acc[e.category || 'Sem categoria'] ??= []).push(e);
    return acc;
  }, {});

  const toggleExercise = (eid) => {
    const next = selectedSet.has(eid)
      ? form.contraindicated_exercise_ids.filter((id) => id !== eid)
      : [...form.contraindicated_exercise_ids, eid];
    setForm((f) => ({ ...f, contraindicated_exercise_ids: next }));
    if (errors.contraindicated_exercise_ids) setErrors((e) => ({ ...e, contraindicated_exercise_ids: undefined }));
  };

  async function submit(e) {
    e.preventDefault();
    const errs = validateRestriction(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      if (initial?.id) {
        await api.put(`/restrictions/${initial.id}`, form);
        toast.success('Restrição atualizada.');
      } else {
        await api.post(`/students/${studentId}/restrictions`, form);
        toast.success('Restrição registrada.');
      }
      onSaved();
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      wide
      onClose={onClose}
      title={initial?.id ? 'Editar restrição física' : 'Nova restrição física'}
    >
      <form className="stack" noValidate onSubmit={submit}>
        <Field label="Título da restrição / lesão" error={errors.title} hint="Ex.: Condromalácia no joelho direito">
          {(a) => (
            <input
              {...a}
              className="input"
              maxLength={80}
              required
              value={form.title}
              onChange={(e) => {
                setForm((f) => ({ ...f, title: e.target.value }));
                if (errors.title) setErrors((x) => ({ ...x, title: undefined }));
              }}
            />
          )}
        </Field>

        <div className="form-grid">
          <Field label="Região ou foco" optional error={errors.region}>
            {(a) => (
              <div className="stack-sm">
                <input
                  {...a}
                  className="input"
                  maxLength={40}
                  placeholder="Ex.: Joelho"
                  value={form.region}
                  onChange={(e) => setForm((f) => ({ ...f, region: e.target.value }))}
                />
                <div className="chips">
                  {RESTRICTION_REGIONS.map((region) => (
                    <button
                      key={region}
                      type="button"
                      className="chip"
                      aria-pressed={form.region === region}
                      onClick={() => setForm((f) => ({ ...f, region: f.region === region ? '' : region }))}
                    >
                      {region}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </Field>

          <Field label="Nível de alerta" error={errors.severity}>
            {() => (
              <div className="segmented" role="group" aria-label="Nível de alerta">
                <button
                  type="button"
                  aria-pressed={form.severity === 'atencao'}
                  onClick={() => setForm((f) => ({ ...f, severity: 'atencao' }))}
                >
                  Atenção
                </button>
                <button
                  type="button"
                  aria-pressed={form.severity === 'alta'}
                  onClick={() => setForm((f) => ({ ...f, severity: 'alta' }))}
                >
                  Restrição alta
                </button>
              </div>
            )}
          </Field>
        </div>

        <Field label="Observações clínicas / cuidados" optional error={errors.notes}>
          {(a) => (
            <textarea
              {...a}
              className="textarea"
              maxLength={500}
              placeholder="Cuidados de amplitude, carga, posição ou recomendações médicas."
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            />
          )}
        </Field>

        <div className="field">
          <label className="field-label" htmlFor="ex-filter">
            Exercícios contraindicados <span className="opt">(opcional · {form.contraindicated_exercise_ids.length} selecionado(s))</span>
          </label>
          <input
            id="ex-filter"
            className="input input-sm"
            type="search"
            placeholder="Filtrar exercícios por nome…"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
          />
          <div className="ex-picker-scroll">
            {exercises.loading && !exercises.data ? (
              <p className="small muted">Carregando exercícios…</p>
            ) : available.length === 0 ? (
              <p className="small muted">Nenhum exercício encontrado.</p>
            ) : (
              Object.entries(grouped).sort(([a], [b]) => a.localeCompare(b, 'pt-BR')).map(([cat, list]) => (
                <div key={cat} className="stack-sm">
                  <div className="eyebrow">{cat}</div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: '0 14px' }}>
                    {list.map((ex) => (
                      <label key={ex.id} className="check">
                        <input
                          type="checkbox"
                          checked={selectedSet.has(ex.id)}
                          onChange={() => toggleExercise(ex.id)}
                        />
                        <span className="small">{ex.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
          <span className="field-hint">Quando algum desses exercícios entrar no treino do aluno, o sistema exibirá um alerta preventivo.</span>
        </div>

        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy && <span className="spinner" aria-hidden="true" />}
            {initial?.id ? 'Salvar alterações' : 'Registrar restrição'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function HealthPanel({ student, restrictions = [], anamnesisInvite = null, anamnesisRenewal = null, onSendAnamnesis, onChange }) {
  const toast = useToast();
  const settings = useSettings();
  const schemaState = useApi('/anamnesis-schema');
  const [modal, setModal] = useState(null); // null | 'new' | restriction | { notes }
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const [anamnesis, setAnamnesis] = useState(() => normalizeAnamnesis(student.anamnesis));
  const [anamnesisErrors, setAnamnesisErrors] = useState({});
  const [savingAnamnesis, setSavingAnamnesis] = useState(false);

  useEffect(() => {
    setAnamnesis(normalizeAnamnesis(student.anamnesis));
    setAnamnesisErrors({});
  }, [student.id, student.anamnesis]);

  const activeRestrictions = restrictions.filter((r) => r.active);
  const positiveCount = parqPositiveCount(anamnesis);
  const answers = anamnesis.answers ?? {};
  const hasAnyAnswer = Object.values(answers).some((v) => (typeof v === 'boolean' ? true : Boolean(String(v ?? '').trim())));
  const filledOnce = Boolean(anamnesis.parq_date || anamnesis.updated_at || anamnesis.submitted_by_student_at || positiveCount > 0 || hasAnyAnswer);
  const defaultMonths = settings?.anamnesisValidityMonths ?? DEFAULT_ANAMNESIS_VALIDITY_MONTHS;
  const renewal = computeAnamnesisRenewal(anamnesis, { today: toISODate(), defaultMonths }) ?? anamnesisRenewal;
  const schema = schemaState.data ? normalizeAnamnesisSchema(schemaState.data) : null;
  const visibleFields = schema
    ? schema.fields.filter((f) => {
      if (f.active) return true;
      const val = answers[f.key];
      return typeof val === 'boolean' || Boolean(String(val ?? '').trim());
    })
    : [];
  const painsReport = String(answers.pains_injuries ?? '').trim();

  async function toggleActive(r) {
    setBusyId(r.id);
    try {
      await api.put(`/restrictions/${r.id}`, { active: !r.active });
      toast.success(r.active ? 'Restrição marcada como resolvida.' : 'Restrição reativada.');
      onChange();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusyId(null);
    }
  }

  async function removeRestriction() {
    if (!confirmDelete) return;
    setBusyId(confirmDelete.id);
    try {
      await api.del(`/restrictions/${confirmDelete.id}`);
      toast.success('Restrição excluída.');
      setConfirmDelete(null);
      onChange();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setBusyId(null);
    }
  }

  async function saveAnamnesisForm(e) {
    e.preventDefault();
    const errs = validateAnamnesis(anamnesis);
    setAnamnesisErrors(errs);
    if (Object.keys(errs).length) return;
    setSavingAnamnesis(true);
    try {
      await api.put(`/students/${student.id}/anamnesis`, anamnesis);
      toast.success('Anamnese e PAR-Q salvos.');
      onChange();
    } catch (err) {
      setAnamnesisErrors(err.fieldErrors ?? {});
      toast.error(err.message);
    } finally {
      setSavingAnamnesis(false);
    }
  }

  return (
    <div className="stack">
      <section className="card" aria-labelledby="h-restr">
        <div className="card-head">
          <div>
            <h2 id="h-restr">Restrições físicas e lesões</h2>
            <p className="small muted">
              {activeRestrictions.length > 0
                ? `${activeRestrictions.length} restrição(ões) ativa(s) · alertam automaticamente na montagem e no atendimento.`
                : 'Nenhuma restrição ativa registrada para este aluno.'}
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => setModal('new')}>
            <Plus aria-hidden="true" />Adicionar restrição
          </button>
        </div>

        {painsReport && (
          <div className="card-body" style={{ borderBottom: '1px solid var(--line)', paddingTop: 14, paddingBottom: 14 }}>
            <div className="notice notice-warning" role="note">
              <AlertTriangle aria-hidden="true" />
              <div className="grow stack-sm" style={{ gap: 6 }}>
                <div>
                  <strong>Relato de dor/limitação na anamnese:</strong>{' '}
                  <span style={{ whiteSpace: 'pre-wrap' }}>{painsReport}</span>
                </div>
                <div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setModal({ notes: painsReport })}
                  >
                    <Plus aria-hidden="true" />Transformar relato em restrição
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {restrictions.length === 0 ? (
          <EmptyState
            icon={ShieldAlert}
            title="Sem restrições cadastradas"
            action={<button type="button" className="btn btn-secondary" onClick={() => setModal('new')}>Adicionar restrição</button>}
          >
            Registre lesões, limitações articulares e exercícios contraindicados para receber alertas na ficha e no atendimento.
          </EmptyState>
        ) : (
          <ul className="list">
            {restrictions.map((r) => (
              <li key={r.id} className={`restriction-item ${r.active ? '' : 'is-inactive'}`}>
                <div className="restriction-head">
                  <div className="grow stack-sm">
                    <div className="row" style={{ gap: 8 }}>
                      <span className={`tag ${r.severity === 'alta' ? 'tag-danger' : 'tag-warning'}`}>
                        <AlertTriangle aria-hidden="true" />{SEVERITY_LABEL[r.severity] ?? 'Atenção'}
                      </span>
                      {r.region && <span className="token">{r.region}</span>}
                      {!r.active && <span className="tag tag-outline">Resolvida</span>}
                    </div>
                    <div className="strong">{r.title}</div>
                    {r.notes && <p className="small muted" style={{ whiteSpace: 'pre-wrap' }}>{r.notes}</p>}
                    {r.contraindicated_exercises?.length > 0 && (
                      <div className="chips-lite" style={{ marginTop: 4 }}>
                        <span className="xs muted" style={{ alignSelf: 'center', marginRight: 4 }}>Evitar:</span>
                        {r.contraindicated_exercises.map((ex) => (
                          <span key={ex.id} className="token">{ex.name}</span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="row" style={{ gap: 6, flexShrink: 0 }}>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModal(r)} disabled={busyId === r.id}>
                      <Pencil aria-hidden="true" />Editar
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => toggleActive(r)} disabled={busyId === r.id}>
                      {r.active ? <><Check aria-hidden="true" />Resolver</> : <><RotateCcw aria-hidden="true" />Reativar</>}
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmDelete(r)} disabled={busyId === r.id} aria-label={`Excluir ${r.title}`}>
                      <Trash2 aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card" aria-labelledby="h-parq">
        <div className="card-head">
          <div>
            <h2 id="h-parq">Anamnese & PAR-Q</h2>
            <p className="small muted">Questionário configurável em Configurações e preenchível pelo aluno via WhatsApp.</p>
          </div>
          <div className="row" style={{ gap: 8 }}>
            {/* LGPD art. 8º §2º: data/hora do aceite e versão do texto que o aluno leu (gravados no envio). */}
            {student.extra?.anamnesis_consent ? (
              <span className="tag tag-outline">
                Consentimento em {formatDateTimeBR(student.extra.anamnesis_consent.accepted_at)} (texto {student.extra.anamnesis_consent.version})
              </span>
            ) : null}
            {anamnesis.submitted_by_student_at ? (
              <span className="tag tag-gold">Respondida pelo aluno em {formatDateBR(anamnesis.submitted_by_student_at.slice(0, 10))}</span>
            ) : anamnesisInvite?.status === 'pending' ? (
              <span className="tag tag-outline">Link aguardando resposta</span>
            ) : null}
            {!filledOnce ? (
              <span className="tag tag-outline">Não preenchido</span>
            ) : positiveCount === 0 ? (
              <span className="tag tag-success"><Check aria-hidden="true" />PAR-Q liberado (0/7)</span>
            ) : anamnesis.medical_clearance ? (
              <span className="tag tag-warning"><AlertTriangle aria-hidden="true" />PAR-Q positivo ({positiveCount}/7) · Liberação OK</span>
            ) : (
              <span className="tag tag-danger"><ShieldAlert aria-hidden="true" />PAR-Q positivo ({positiveCount}/7) · Atenção médica</span>
            )}
            {renewal?.status === 'valid' && (
              <span className="tag tag-success">Em dia até {formatDateBR(renewal.due_date)}</span>
            )}
            {renewal?.status === 'due_soon' && (
              <span className="tag tag-warning">
                {renewal.days_remaining === 0
                  ? `Vence hoje (${formatDateBR(renewal.due_date)})`
                  : `Vence em ${renewal.days_remaining} dia(s) (${formatDateBR(renewal.due_date)})`}
              </span>
            )}
            {renewal?.status === 'expired' && (
              <span className="tag tag-danger">Vencida em {formatDateBR(renewal.due_date)}</span>
            )}
            {(!renewal || renewal.status === 'none') && (
              <span className="tag tag-outline">
                {anamnesis.renewal_mode === 'none' ? 'Sem renovação' : 'Renovação não programada'}
              </span>
            )}
            {onSendAnamnesis && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={onSendAnamnesis}>
                <Send aria-hidden="true" />Anamnese do aluno
              </button>
            )}
          </div>
        </div>

        <form className="card-body stack" onSubmit={saveAnamnesisForm}>
          {positiveCount > 0 && !anamnesis.medical_clearance && (
            <div className="notice notice-danger" role="status">
              <ShieldAlert aria-hidden="true" />
              <span>
                Há <strong>{positiveCount}</strong> resposta(s) &ldquo;Sim&rdquo; no PAR-Q sem liberação médica registrada. Recomende avaliação médica antes de progredir cargas.
              </span>
            </div>
          )}

          {(!schema || schema.include_parq) && (
            <div className="parq-list">
              {PARQ_QUESTIONS.map((q, idx) => {
                const yes = !!anamnesis.parq[q.key];
                return (
                  <div key={q.key} className="parq-row">
                    <span className="parq-question">{idx + 1}. {q.label}</span>
                    <div className="segmented" role="group" aria-label={`Pergunta ${idx + 1}`}>
                      <button
                        type="button"
                        aria-pressed={!yes}
                        onClick={() => setAnamnesis((a) => ({ ...a, parq: { ...a.parq, [q.key]: false } }))}
                      >
                        Não
                      </button>
                      <button
                        type="button"
                        aria-pressed={yes}
                        onClick={() => setAnamnesis((a) => ({ ...a, parq: { ...a.parq, [q.key]: true } }))}
                      >
                        Sim
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="form-grid" style={{ alignItems: 'end' }}>
            <Field label="Data do PAR-Q" optional error={anamnesisErrors.parq_date}>
              {(a) => (
                <input
                  {...a}
                  className="input num"
                  type="date"
                  value={anamnesis.parq_date}
                  onChange={(e) => setAnamnesis((prev) => ({ ...prev, parq_date: e.target.value }))}
                />
              )}
            </Field>
            <Field label="Renovação da anamnese" error={anamnesisErrors.renewal_mode}>
              {(a) => (
                <select
                  {...a}
                  className="select"
                  value={anamnesis.renewal_mode}
                  onChange={(e) => {
                    const mode = e.target.value;
                    setAnamnesis((prev) => ({
                      ...prev,
                      renewal_mode: mode,
                      renewal_date: mode === 'custom' ? prev.renewal_date : '',
                    }));
                    setAnamnesisErrors((err) => ({ ...err, renewal_mode: undefined, renewal_date: undefined }));
                  }}
                >
                  <option value="auto">
                    {defaultMonths > 0
                      ? `Automática (${defaultMonths} ${defaultMonths === 1 ? 'mês' : 'meses'} — padrão do estúdio)`
                      : 'Automática (desativada em Configurações)'}
                  </option>
                  <option value="custom">Data personalizada</option>
                  <option value="none">Sem renovação</option>
                </select>
              )}
            </Field>
            {anamnesis.renewal_mode === 'custom' && (
              <Field label="Data da próxima renovação" error={anamnesisErrors.renewal_date}>
                {(a) => (
                  <input
                    {...a}
                    className="input num"
                    type="date"
                    required
                    value={anamnesis.renewal_date}
                    onChange={(e) => {
                      setAnamnesis((prev) => ({ ...prev, renewal_date: e.target.value }));
                      setAnamnesisErrors((err) => ({ ...err, renewal_date: undefined }));
                    }}
                  />
                )}
              </Field>
            )}
            <label className="check" style={{ marginBottom: 4 }}>
              <input
                type="checkbox"
                checked={anamnesis.medical_clearance}
                onChange={(e) => setAnamnesis((prev) => ({ ...prev, medical_clearance: e.target.checked }))}
              />
              <span>Liberação médica apresentada</span>
            </label>
          </div>

          {!schema ? (
            <Loading rows={3} />
          ) : (
            <AnamnesisFields
              fields={visibleFields}
              answers={answers}
              showInactiveBadge
              onChange={(key, val) => setAnamnesis((prev) => ({
                ...prev,
                answers: { ...(prev.answers ?? {}), [key]: val },
                ...(key === 'goals' || key === 'medications' || key === 'surgeries' || key === 'clinical_notes'
                  ? { [key]: String(val ?? '') }
                  : {}),
              }))}
            />
          )}

          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={savingAnamnesis}>
              {savingAnamnesis && <span className="spinner" aria-hidden="true" />}Salvar anamnese
            </button>
          </div>
        </form>
      </section>

      <RestrictionDialog
        open={!!modal}
        studentId={student.id}
        initial={modal === 'new' ? null : modal}
        onClose={() => setModal(null)}
        onSaved={() => { setModal(null); onChange(); }}
      />

      <ConfirmDialog
        open={!!confirmDelete}
        title="Excluir restrição?"
        danger
        confirmLabel="Excluir"
        busy={busyId === confirmDelete?.id}
        message={confirmDelete && <p>Remover permanentemente <strong>{confirmDelete.title}</strong> do histórico de saúde?</p>}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={removeRestriction}
      />
    </div>
  );
}
