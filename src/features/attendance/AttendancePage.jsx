import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ClipboardList, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { Async, PageHeader, AttendanceTag, RescheduleTag, EmptyState, Field } from '../../components/ui.jsx';
import { addDays, toISODate, formatDateBR, WEEKDAYS_SHORT, weekdayOf } from '../../../shared/domain/time.js';

const FILTERS = [
  ['todos', 'Todos'], ['falta', 'Faltas'], ['remarcacao', 'Remarcações'], ['presente', 'Presenças'], ['pendente', 'Pendentes'],
];
const PAGE_SIZES = [25, 50, 75, 100];

/** Minúsculas e sem acento: "Márcia" encontra "marcia". */
const normalize = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR');

export function AttendancePage() {
  const today = toISODate();
  const [range, setRange] = useState({ from: addDays(today, -29), to: today });
  const [student, setStudent] = useState('');
  const [filter, setFilter] = useState('todos');
  const state = useApi(`/attendance?from=${range.from}&to=${range.to}${student ? `&studentId=${student}` : ''}`);
  const students = useApi('/students');

  const [q, setQ] = useState('');
  const [pageSize, setPageSize] = useState(25);
  const [page, setPage] = useState(0);

  const rows = useMemo(() => {
    const term = normalize(q.trim());
    return (state.data?.rows ?? []).filter((r) => {
      if (term && !normalize(r.student_name).includes(term)) return false;
      if (filter === 'todos') return true;
      if (filter === 'remarcacao') return r.kind === 'remarcacao' || r.rescheduled_id;
      return r.attendance === filter;
    });
  }, [state.data, filter, q]);

  // Qualquer mudança de filtro, busca ou tamanho volta para a primeira página.
  useEffect(() => { setPage(0); }, [filter, q, pageSize, range, student]);

  const pages = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, pages - 1);
  const pageRows = rows.slice(current * pageSize, (current + 1) * pageSize);

  return (
    <>
      <PageHeader title="Frequência" eyebrow="Registro de presenças" subtitle="Presenças, faltas e remarcações no período." />
      <div className="card card-pad" style={{ marginBottom: 24 }}>
        <div className="form-grid">
          <Field label="De">{(a) => <input className="input num" type="date" {...a} value={range.from} max={range.to} onChange={(e) => e.target.value && setRange((r) => ({ ...r, from: e.target.value }))} />}</Field>
          <Field label="Até">{(a) => <input className="input num" type="date" {...a} value={range.to} min={range.from} onChange={(e) => e.target.value && setRange((r) => ({ ...r, to: e.target.value }))} />}</Field>
          <Field label="Aluno">
            {(a) => (
              <select className="select" {...a} value={student} onChange={(e) => setStudent(e.target.value)}>
                <option value="">Todos os alunos</option>
                {(students.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            )}
          </Field>
        </div>
      </div>
      <Async state={state} rows={6}>
        {(d) => (
          <div className="stack-lg">
            <div className="stats" style={{ marginBottom: 0 }}>
              <div className="stat"><div className="eyebrow">Atendimentos</div><div className="stat-value">{d.totals.total}</div></div>
              <div className="stat"><div className="eyebrow">Presenças</div><div className="stat-value">{d.totals.presente}</div></div>
              <div className="stat"><div className="eyebrow">Faltas</div><div className="stat-value">{d.totals.falta}</div></div>
              <div className="stat"><div className="eyebrow">Remarcações</div><div className="stat-value">{d.totals.remarcacoes}</div></div>
            </div>

            {!student && d.students.length > 0 && (
              <section className="card" aria-labelledby="h-por-aluno">
                <div className="card-head"><h2 id="h-por-aluno">Por aluno</h2></div>
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th scope="col">Aluno</th><th scope="col" className="right">Presenças</th><th scope="col" className="right">Faltas</th><th scope="col" className="right">Remarcações</th><th scope="col" className="right">Pendentes</th></tr></thead>
                    <tbody>
                      {d.students.map((s) => (
                        <tr key={s.student_id}>
                          <td><Link className="row-link" to={`/alunos/${s.student_id}?aba=frequencia`}>{s.student_name}</Link></td>
                          <td className="right num">{s.presente}</td>
                          <td className="right num" style={s.falta ? { color: 'var(--danger)', fontWeight: 700 } : undefined}>{s.falta}</td>
                          <td className="right num">{s.remarcacoes}</td>
                          <td className="right num muted">{s.pendente}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            <section className="card" aria-labelledby="h-registros">
              <div className="card-head">
                <h2 id="h-registros">Registros</h2>
                <div className="segmented" role="group" aria-label="Filtrar registros">
                  {FILTERS.map(([k, l]) => <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</button>)}
                </div>
              </div>
              <div className="card-pad" style={{ paddingBottom: 0 }}>
                <div className="search">
                  <Search aria-hidden="true" />
                  <input className="input" type="search" placeholder="Pesquisar aluno" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Pesquisar registros pelo nome do aluno" />
                </div>
              </div>
              {rows.length === 0 ? <EmptyState icon={ClipboardList} title="Nenhum registro com este filtro" /> : (
                <>
                <div className="table-wrap">
                  <table className="table">
                    <thead><tr><th scope="col">Data</th><th scope="col">Horário</th><th scope="col">Aluno</th><th scope="col">Presença</th><th scope="col">Remarcação</th></tr></thead>
                    <tbody>
                      {pageRows.map((r) => (
                        <tr key={r.id}>
                          <td className="num">{WEEKDAYS_SHORT[weekdayOf(r.date)]}, {formatDateBR(r.date)}</td>
                          <td className="num">{r.start_time}</td>
                          <td>{r.student_name}</td>
                          <td><AttendanceTag status={r.attendance} /></td>
                          <td><RescheduleTag appt={r} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="pager">
                  <label className="pager-size small muted">
                    Exibir
                    <select className="select" value={pageSize} onChange={(e) => setPageSize(Number(e.target.value))} aria-label="Registros por página">
                      {PAGE_SIZES.map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                    por página
                  </label>
                  <span className="small muted num" aria-live="polite">
                    {current * pageSize + 1}–{current * pageSize + pageRows.length} de {rows.length}
                  </span>
                  <div className="pager-nav">
                    <button type="button" className="btn btn-secondary btn-icon btn-sm" onClick={() => setPage(current - 1)} disabled={current === 0} aria-label="Página anterior"><ChevronLeft /></button>
                    <span className="small num">{current + 1} / {pages}</span>
                    <button type="button" className="btn btn-secondary btn-icon btn-sm" onClick={() => setPage(current + 1)} disabled={current >= pages - 1} aria-label="Próxima página"><ChevronRight /></button>
                  </div>
                </div>
                </>
              )}
            </section>
          </div>
        )}
      </Async>
    </>
  );
}
