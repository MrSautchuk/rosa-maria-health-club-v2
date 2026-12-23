import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowUp, ArrowDown, Trash2, Plus, Copy, Archive, Users, AlertTriangle } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { useToast } from '../../components/Toast.jsx';
import { Field, PageHeader, Loading, ErrorState, EmptyState, Thumb, ConfirmDialog } from '../../components/ui.jsx';
import { BlockInUseDialog } from './BlockInUseDialog.jsx';
import { validateBlock } from '../../../shared/domain/blocks.js';
import { findRestrictionConflicts } from '../../../shared/domain/health.js';
import { WEEKDAYS_SHORT } from '../../../shared/domain/time.js';

/** "Ana Beatriz Moura (Seg, Sex 06:00)" — agrupa os dias de cada aluno. */
function groupUsage(usage) {
  const map = new Map();
  for (const u of usage) {
    if (!map.has(u.student_name)) map.set(u.student_name, []);
    map.get(u.student_name).push(`${WEEKDAYS_SHORT[u.weekday]} ${u.start_time}`);
  }
  return [...map.entries()].map(([name, days]) => `${name} (${days.join(', ')})`).join('; ');
}

let keySeq = 0;
const withKey = (it) => ({ ...it, key: ++keySeq, sets: it.sets ?? '', load: it.load ?? '', rest: it.rest ?? '', notes: it.notes ?? '' });

export function BlockEditor() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const toast = useToast();
  const exercises = useApi('/exercises');
  const block = useApi(isNew ? null : `/blocks/${id}`);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [toAdd, setToAdd] = useState('');
  const [inUse, setInUse] = useState(null);
  const [confirmArchive, setConfirmArchive] = useState(false);

  useEffect(() => { setForm(null); setErrors({}); }, [id]);
  useEffect(() => {
    if (form) return;
    if (isNew) setForm({ name: '', notes: '', items: [] });
    else if (block.data && String(block.data.id) === id) {
      setForm({ name: block.data.name, notes: block.data.notes, items: block.data.items.map(withKey) });
    }
  }, [isNew, block.data, form, id]);

  if (block.error) return <ErrorState error={block.error} onRetry={block.reload} />;
  if (!form || (exercises.loading && !exercises.data)) return <Loading rows={6} />;

  const exById = new Map((exercises.data?.items ?? []).map((e) => [e.id, e]));
  const available = (exercises.data?.items ?? []).filter((e) => e.active);
  const byCategory = available.reduce((acc, e) => {
    (acc[e.category || 'Sem categoria'] ??= []).push(e);
    return acc;
  }, {});

  const setField = (k, v) => { setForm((f) => ({ ...f, [k]: v })); setErrors((e) => ({ ...e, [k]: undefined })); };
  const setItem = (i, k, v) => {
    setForm((f) => ({ ...f, items: f.items.map((it, j) => (j === i ? { ...it, [k]: v } : it)) }));
    setErrors((e) => ({ ...e, [`items.${i}.${k}`]: undefined }));
  };
  const move = (i, d) => setForm((f) => {
    const items = [...f.items];
    [items[i], items[i + d]] = [items[i + d], items[i]];
    return { ...f, items };
  });
  const removeItem = (i) => setForm((f) => ({ ...f, items: f.items.filter((_, j) => j !== i) }));
  const addItem = () => {
    if (!toAdd) return;
    setForm((f) => ({ ...f, items: [...f.items, withKey({ exercise_id: Number(toAdd), sets: 3, reps: '12' })] }));
    setErrors((e) => ({ ...e, items: undefined }));
    setToAdd('');
  };

  const payload = () => ({
    name: form.name, notes: form.notes,
    items: form.items.map(({ exercise_id, sets, reps, load, rest, notes }) => ({ exercise_id, sets: sets === '' ? null : Number(sets), reps, load, rest, notes })),
  });

  async function save(e) {
    e?.preventDefault();
    const errs = validateBlock(payload());
    setErrors(errs);
    if (Object.keys(errs).length) { toast.error('Revise os campos destacados.'); return; }
    setBusy(true);
    try {
      if (isNew) {
        const b = await api.post('/blocks', payload());
        toast.success('Treino criado.');
        navigate(`/treinos/${b.id}`, { replace: true });
      } else {
        await api.put(`/blocks/${id}`, payload());
        toast.success('Treino salvo.');
        block.reload({ silent: true });
      }
    } catch (err) {
      if (err.code === 'BLOCK_IN_USE') setInUse(err.data);
      else { setErrors(err.fieldErrors); toast.error(err.message); }
    } finally {
      setBusy(false);
    }
  }

  async function duplicate() {
    try {
      const copy = await api.post(`/blocks/${id}/duplicate`);
      toast.success(`Cópia criada: ${copy.name}.`);
      navigate(`/treinos/${copy.id}`);
    } catch (err) { toast.error(err.message); }
  }

  async function archive() {
    try {
      await api.put(`/blocks/${id}/active`, { active: !block.data.active });
      toast.success(block.data.active ? 'Treino arquivado.' : 'Treino reativado.');
      setConfirmArchive(false);
      block.reload({ silent: true });
    } catch (err) { setConfirmArchive(false); toast.error(err.message); }
  }

  const usage = block.data?.usage ?? [];
  const fullUsage = groupUsage(usage);
  const usageEntries = fullUsage ? fullUsage.split('; ') : [];
  const shownUsage = usageEntries.length > 2
    ? `${usageEntries.slice(0, 2).join('; ')} — e mais ${usageEntries.length - 2} aluno(s).`
    : `${fullUsage}.`;
  const resolvedItems = form.items.map((it) => ({
    ...it,
    exercise_name: exById.get(it.exercise_id)?.name ?? 'Exercício',
  }));
  const liveConflicts = (block.data?.student_restrictions ?? [])
    .map((sr) => ({
      student_name: sr.student_name,
      conflicts: findRestrictionConflicts(sr.restrictions, resolvedItems),
    }))
    .filter((entry) => entry.conflicts.length > 0);
  return (
    <>
      <PageHeader title={isNew ? 'Novo treino' : form.name || 'Treino'} eyebrow="Prescrição de treino" back={{ to: '/treinos', label: 'Treinos' }}
        subtitle={block.data?.source ? <>Criado a partir de <Link to={`/treinos/${block.data.source.id}`}>{block.data.source.name}</Link></> : undefined}
        actions={!isNew && <>
          <button className="btn btn-secondary" onClick={duplicate}><Copy aria-hidden="true" />Duplicar</button>
          <button className="btn btn-ghost" onClick={() => setConfirmArchive(true)}><Archive aria-hidden="true" />{block.data?.active ? 'Arquivar' : 'Reativar'}</button>
        </>} />

      <form className="stack" onSubmit={save} noValidate>
        <div className="card card-pad stack">
          <div className="form-grid">
            <Field label="Nome do treino" error={errors.name}>
              {(a) => <input className="input" {...a} value={form.name} onChange={(e) => setField('name', e.target.value)} placeholder="Ex.: Treino superior A" />}
            </Field>
            <Field label="Observações" optional>
              {(a) => <input className="input" {...a} value={form.notes} onChange={(e) => setField('notes', e.target.value)} />}
            </Field>
          </div>
          {usage.length > 0 && (
            <div className="notice notice-usage">
              <Users aria-hidden="true" />
              <div className="grow">
                <strong>Em uso por {new Set(usage.map((u) => u.student_id)).size} aluno(s)</strong>
                <div className="small usage-list" title={fullUsage}>{shownUsage}</div>
                <div className="xs usage-more">Ao alterar exercícios ou parâmetros, você escolhe: aplicar para todos ou salvar como cópia independente.</div>
              </div>
            </div>
          )}
          {liveConflicts.length > 0 && (
            <div className={`notice ${liveConflicts.some((e) => e.conflicts.some((c) => c.severity === 'alta')) ? 'notice-danger' : 'notice-warning'}`} role="alert">
              <AlertTriangle aria-hidden="true" />
              <div className="grow stack-sm" style={{ gap: 4 }}>
                <strong>Alerta de restrição física nos alunos vinculados</strong>
                <ul className="m-health-list">
                  {liveConflicts.map((entry) => (
                    <li key={entry.student_name}>
                      <strong>{entry.student_name}:</strong>{' '}
                      {entry.conflicts.map((c) => `${c.exercise_name} (${c.title})`).join('; ')}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>

        <section className="card" aria-labelledby="h-ex">
          <div className="card-head">
            <h2 id="h-ex">Exercícios e parâmetros</h2>
            <span className="small muted">{form.items.length} exercício(s)</span>
          </div>
          {form.items.length === 0 ? (
            <EmptyState title="Nenhum exercício no treino">Adicione exercícios abaixo e defina séries, repetições, carga e descanso.</EmptyState>
          ) : (
            <div className="table-wrap">
              <table className="table items-table">
                <thead><tr>
                  <th scope="col" className="col-n">#</th><th scope="col">Exercício</th><th scope="col" className="col-sets">Séries</th><th scope="col" className="col-reps">Repetições</th>
                  <th scope="col" className="col-load">Carga</th><th scope="col" className="col-rest">Descanso</th><th scope="col">Observações</th><th scope="col" className="col-actions"><span className="sr-only">Ordem e remoção</span></th>
                </tr></thead>
                <tbody>
                  {form.items.map((it, i) => {
                    const ex = exById.get(it.exercise_id);
                    const err = (k) => errors[`items.${i}.${k}`];
                    const name = ex?.name ?? 'Exercício';
                    return (
                      <tr key={it.key}>
                        <td className="col-n">{i + 1}</td>
                        <td><div className="row" style={{ flexWrap: 'nowrap' }}><Thumb photo={ex?.photo} alt="" /><span className="ex-name">{name}</span></div></td>
                        <td><input className="input num" type="number" min={1} max={20} aria-label={`Séries — ${name}`} aria-invalid={!!err('sets')} value={it.sets} onChange={(e) => setItem(i, 'sets', e.target.value)} />
                          {err('sets') && <span className="field-error xs">{err('sets')}</span>}</td>
                        <td><input className="input" aria-label={`Repetições — ${name}`} aria-invalid={!!err('reps')} value={it.reps} onChange={(e) => setItem(i, 'reps', e.target.value)} placeholder="12" />
                          {err('reps') && <span className="field-error xs">{err('reps')}</span>}</td>
                        <td><input className="input" aria-label={`Carga — ${name}`} value={it.load} onChange={(e) => setItem(i, 'load', e.target.value)} placeholder="opcional" /></td>
                        <td><input className="input" aria-label={`Descanso — ${name}`} value={it.rest} onChange={(e) => setItem(i, 'rest', e.target.value)} placeholder="opcional" /></td>
                        <td><input className="input" aria-label={`Observações — ${name}`} value={it.notes} onChange={(e) => setItem(i, 'notes', e.target.value)} placeholder="opcional" /></td>
                        <td className="col-actions">
                          <button type="button" className="btn btn-ghost btn-icon btn-sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Subir ${name}`}><ArrowUp /></button>
                          <button type="button" className="btn btn-ghost btn-icon btn-sm" disabled={i === form.items.length - 1} onClick={() => move(i, 1)} aria-label={`Descer ${name}`}><ArrowDown /></button>
                          <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={() => removeItem(i)} aria-label={`Remover ${name} do treino`}><Trash2 /></button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <div className="block-add">
            <select className="select" value={toAdd} onChange={(e) => setToAdd(e.target.value)} aria-label="Exercício a adicionar">
              <option value="">Escolha um exercício para adicionar</option>
              {Object.entries(byCategory).sort(([a], [b]) => a.localeCompare(b)).map(([cat, list]) => (
                <optgroup key={cat} label={cat}>{list.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</optgroup>
              ))}
            </select>
            <button type="button" className="btn btn-secondary" onClick={addItem} disabled={!toAdd}><Plus aria-hidden="true" />Adicionar exercício</button>
            <Link to="/exercicios/novo" className="small">Cadastrar novo exercício</Link>
            {errors.items && <span className="field-error"><AlertTriangle size={14} aria-hidden="true" />{errors.items}</span>}
          </div>
        </section>

        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={() => navigate('/treinos')}>Voltar</button>
          <button className="btn btn-primary" disabled={busy}>{busy && <span className="spinner" aria-hidden="true" />}Salvar treino</button>
        </div>
      </form>

      <BlockInUseDialog info={inUse} blockId={id} originalName={block.data?.name} payload={inUse ? payload() : null}
        onClose={() => setInUse(null)}
        onUpdated={() => { setInUse(null); block.reload({ silent: true }); }}
        onCopied={(copy) => { setInUse(null); navigate(`/treinos/${copy.id}`); }} />

      <ConfirmDialog open={confirmArchive} title={block.data?.active ? 'Arquivar treino?' : 'Reativar treino?'}
        message={block.data?.active
          ? 'O treino sai da lista de escolha da programação. Treinos já realizados continuam no histórico.'
          : 'O treino volta a aparecer para ser associado aos alunos.'}
        confirmLabel={block.data?.active ? 'Arquivar' : 'Reativar'}
        onCancel={() => setConfirmArchive(false)} onConfirm={archive} />
    </>
  );
}
