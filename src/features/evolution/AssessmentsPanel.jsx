import { useEffect, useState } from 'react';
import { Plus, Ruler, Pencil, CalendarClock } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { useSettings } from '../../lib/settings.jsx';
import { useToast } from '../../components/Toast.jsx';
import { Async, EmptyState, Dialog } from '../../components/ui.jsx';
import { LineChart } from '../../components/LineChart.jsx';
import { AssessmentForm } from './AssessmentForm.jsx';
import {
  DEFAULT_ASSESSMENT_INTERVAL_DAYS,
  computeAssessmentReminder,
  evolutionSummary,
  compareAssessments,
  formatNumber,
  formatSigned,
  normalizeAssessmentReminder,
  validateAssessmentReminder,
} from '../../../shared/domain/evolution.js';
import { formatDateBR, toISODate } from '../../../shared/domain/time.js';

function VariationText({ v, unit }) {
  if (!v) return <span className="muted">—</span>;
  return (
    <span className="num">
      {formatSigned(v.absolute)} {unit}{v.percent != null && <span className="muted"> ({formatSigned(v.percent)}%)</span>}
    </span>
  );
}

export function AssessmentsPanel({ studentId, assessmentReminder = null, assessmentStatus = null, onReminderChange }) {
  const settings = useSettings();
  const toast = useToast();
  const list = useApi(`/students/${studentId}/assessments`);
  const types = useApi('/measurement-types?all=1');
  const [editing, setEditing] = useState(null); // null | 'new' | assessment
  const [cmp, setCmp] = useState({ a: '', b: '' });
  const [reminder, setReminder] = useState(() => normalizeAssessmentReminder(assessmentReminder));
  const [reminderErr, setReminderErr] = useState(null);
  const [savingReminder, setSavingReminder] = useState(false);

  useEffect(() => {
    setReminder(normalizeAssessmentReminder(assessmentReminder));
    setReminderErr(null);
  }, [studentId, assessmentReminder]);

  const assessments = list.data ?? [];
  useEffect(() => {
    if (assessments.length >= 2) setCmp({ a: String(assessments[0].id), b: String(assessments.at(-1).id) });
  }, [list.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const reload = () => { list.reload({ silent: true }); types.reload({ silent: true }); onReminderChange?.(); };
  const allTypes = types.data ?? [];
  // Mostra medidas ativas e também inativas que tenham valores registrados
  const usedTypes = allTypes.filter((t) => t.active || assessments.some((a) => a.values[t.id] != null));
  const defaultIntervalDays = settings?.assessmentIntervalDays ?? DEFAULT_ASSESSMENT_INTERVAL_DAYS;
  const lastDate = assessments.reduce((max, a) => (!max || a.date > max ? a.date : max), null);
  const status = computeAssessmentReminder(reminder, lastDate, { today: toISODate(), defaultDays: defaultIntervalDays }) ?? assessmentStatus;

  async function saveReminder(e) {
    e.preventDefault();
    const errs = validateAssessmentReminder(reminder);
    if (Object.keys(errs).length) {
      setReminderErr(errs.date ?? errs.mode);
      return;
    }
    setSavingReminder(true);
    try {
      await api.put(`/students/${studentId}/assessment-reminder`, reminder);
      toast.success('Lembrete de avaliação salvo.');
      onReminderChange?.();
    } catch (err) {
      setReminderErr(err.fieldErrors?.date ?? err.message);
      toast.error(err.message);
    } finally {
      setSavingReminder(false);
    }
  }

  return (
    <Async state={list} rows={5}>
      {() => {
        const summary = evolutionSummary(assessments, usedTypes).filter((s) => s.points.length > 0);
        const A = assessments.find((x) => String(x.id) === cmp.a);
        const B = assessments.find((x) => String(x.id) === cmp.b);
        return (
          <div className="stack-lg">
            <div className="row-between">
              <div>
                <h2>Avaliações físicas</h2>
                <p className="small muted">{assessments.length} avaliação(ões) registrada(s). A interpretação dos resultados é da profissional.</p>
              </div>
              <button className="btn btn-primary" onClick={() => setEditing('new')}><Plus aria-hidden="true" />Nova avaliação</button>
            </div>

            <form className="card card-pad" onSubmit={saveReminder}>
              <div className="row-between" style={{ gap: 12, flexWrap: 'wrap' }}>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <CalendarClock size={18} aria-hidden="true" style={{ color: 'var(--gold-on-dark)' }} />
                  <strong>Lembrete de reavaliação</strong>
                  {status?.status === 'ok' && (
                    <span className="tag tag-success">Em dia até {formatDateBR(status.due_date)}</span>
                  )}
                  {status?.status === 'due_soon' && (
                    <span className="tag tag-warning">
                      {status.days_remaining === 0
                        ? `Vence hoje (${formatDateBR(status.due_date)})`
                        : `Em ${status.days_remaining} dia(s) (${formatDateBR(status.due_date)})`}
                    </span>
                  )}
                  {status?.status === 'overdue' && (
                    <span className="tag tag-danger">Atrasada desde {formatDateBR(status.due_date)}</span>
                  )}
                  {(!status || status.status === 'none') && (
                    <span className="tag tag-outline">
                      {reminder.mode === 'none'
                        ? 'Sem lembrete'
                        : defaultIntervalDays <= 0
                          ? 'Lembrete global desativado'
                          : 'Registre uma avaliação para iniciar'}
                    </span>
                  )}
                </div>

                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <select
                    className="select input-sm"
                    aria-label="Modo do lembrete de avaliação"
                    value={reminder.mode}
                    onChange={(e) => {
                      const mode = e.target.value;
                      setReminder((prev) => ({ mode, date: mode === 'custom' ? prev.date : '' }));
                      setReminderErr(null);
                    }}
                  >
                    <option value="auto">
                      {defaultIntervalDays > 0
                        ? `Automático (${defaultIntervalDays} dias — padrão)`
                        : 'Automático (desativado em Configurações)'}
                    </option>
                    <option value="custom">Data personalizada</option>
                    <option value="none">Sem lembrete</option>
                  </select>
                  {reminder.mode === 'custom' && (
                    <input
                      type="date"
                      className="input input-sm num"
                      aria-label="Data da próxima avaliação"
                      required
                      value={reminder.date}
                      onChange={(e) => {
                        setReminder((prev) => ({ ...prev, date: e.target.value }));
                        setReminderErr(null);
                      }}
                    />
                  )}
                  <button type="submit" className="btn btn-secondary btn-sm" disabled={savingReminder}>
                    {savingReminder ? 'Salvando…' : 'Salvar lembrete'}
                  </button>
                </div>
              </div>
              {reminderErr && <p className="field-error" style={{ marginTop: 8 }}>{reminderErr}</p>}
            </form>

            {assessments.length === 0 ? (
              <div className="card"><EmptyState icon={Ruler} title="Nenhuma avaliação registrada"
                action={<button className="btn btn-primary" onClick={() => setEditing('new')}>Registrar primeira avaliação</button>}>
                Registre peso e medidas com a data da avaliação para acompanhar a evolução.
              </EmptyState></div>
            ) : (
              <>
                <section aria-labelledby="h-evol">
                  <h3 id="h-evol" className="eyebrow" style={{ marginBottom: 12 }}>Evolução por medida · primeira x última</h3>
                  <div className="metric-grid">
                    {summary.map((s) => (
                      <div key={s.type.id} className="card metric">
                        <div className="metric-head">
                          <span className="metric-name">{s.type.name}</span>
                          <span className="xs muted num">{s.points.length} registro(s)</span>
                        </div>
                        <div className="metric-value">{formatNumber(s.last.value)} <small>{s.type.unit}</small></div>
                        <div className="metric-variation small">
                          <VariationText v={s.variation} unit={s.type.unit} />
                          {s.variation && <span> desde {formatDateBR(s.first.date)}</span>}
                          {!s.variation && <span>Registre mais uma avaliação para ver a variação.</span>}
                        </div>
                        <LineChart points={s.points} unit={s.type.unit} label={s.type.name} />
                      </div>
                    ))}
                  </div>
                </section>

                <section className="card" aria-labelledby="h-hist">
                  <div className="card-head"><h3 id="h-hist">Histórico de avaliações</h3></div>
                  <div className="table-wrap">
                    <table className="table">
                      <thead><tr><th scope="col">Data</th>{usedTypes.map((t) => <th scope="col" key={t.id} className="right">{t.name} ({t.unit})</th>)}<th scope="col">Observação</th><th scope="col"><span className="sr-only">Ações</span></th></tr></thead>
                      <tbody>
                        {[...assessments].reverse().map((a) => (
                          <tr key={a.id}>
                            <td className="num">{formatDateBR(a.date)}</td>
                            {usedTypes.map((t) => <td key={t.id} className="right num">{formatNumber(a.values[t.id])}</td>)}
                            <td className="small">{a.notes || <span className="muted">—</span>}</td>
                            <td className="right"><button className="btn btn-ghost btn-sm" onClick={() => setEditing(a)} aria-label={`Editar avaliação de ${formatDateBR(a.date)}`}><Pencil aria-hidden="true" />Editar</button></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                {assessments.length >= 2 && (
                  <section className="card" aria-labelledby="h-cmp">
                    <div className="card-head">
                      <h3 id="h-cmp">Comparar avaliações</h3>
                      <div className="row">
                        <select className="select input-sm" value={cmp.a} onChange={(e) => setCmp((c) => ({ ...c, a: e.target.value }))} aria-label="Avaliação inicial">
                          {assessments.map((a) => <option key={a.id} value={a.id}>{formatDateBR(a.date)}</option>)}
                        </select>
                        <span className="muted">→</span>
                        <select className="select input-sm" value={cmp.b} onChange={(e) => setCmp((c) => ({ ...c, b: e.target.value }))} aria-label="Avaliação final">
                          {assessments.map((a) => <option key={a.id} value={a.id}>{formatDateBR(a.date)}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="table-wrap">
                      <table className="table">
                        <thead><tr><th scope="col">Medida</th><th scope="col" className="right">{A ? formatDateBR(A.date) : '—'}</th><th scope="col" className="right">{B ? formatDateBR(B.date) : '—'}</th><th scope="col" className="right">Variação</th></tr></thead>
                        <tbody>
                          {compareAssessments(A, B, usedTypes).map((r) => (
                            <tr key={r.type.id}>
                              <td>{r.type.name}</td>
                              <td className="right num">{formatNumber(r.a)}</td>
                              <td className="right num">{formatNumber(r.b)}</td>
                              <td className="right"><VariationText v={r.variation} unit={r.type.unit} /></td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}
              </>
            )}

            <Dialog open={!!editing} onClose={() => setEditing(null)} wide title={editing === 'new' ? 'Nova avaliação' : 'Editar avaliação'}>
              {editing && (
                <AssessmentForm studentId={studentId} initial={editing === 'new' ? null : editing} types={allTypes.filter((t) => t.active)}
                  onTypesChanged={() => types.reload({ silent: true })}
                  onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />
              )}
            </Dialog>
          </div>
        );
      }}
    </Async>
  );
}
