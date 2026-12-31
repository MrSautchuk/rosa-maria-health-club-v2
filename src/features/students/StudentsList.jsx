import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, ShieldAlert, UserPlus, Users } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { Async, PageHeader, EmptyState, initialsOf } from '../../components/ui.jsx';
export { initialsOf };
import { WEEKDAYS_SHORT, WEEK_ORDER } from '../../../shared/domain/time.js';

/** "Seg, Qua, Sex · 06:00" (agrupa por horário); itens separados para virarem tokens */
export function scheduleSummary(schedules) {
  if (!schedules?.length) return null;
  const byTime = new Map();
  for (const s of schedules) {
    if (!byTime.has(s.start_time)) byTime.set(s.start_time, []);
    byTime.get(s.start_time).push(s.weekday);
  }
  return [...byTime.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([t, days]) => `${days.sort((a, b) => WEEK_ORDER.indexOf(a) - WEEK_ORDER.indexOf(b)).map((d) => WEEKDAYS_SHORT[d]).join(', ')} · ${t}`)
    .join('  |  ');
}

export function StudentsList() {
  const state = useApi('/students');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('ativos');
  const navigate = useNavigate();

  const list = useMemo(() => {
    const term = q.trim().toLocaleLowerCase('pt-BR');
    return (state.data ?? []).filter((s) =>
      (filter === 'todos' || (filter === 'ativos' ? s.active : !s.active)) &&
      (!term || s.name.toLocaleLowerCase('pt-BR').includes(term)));
  }, [state.data, q, filter]);

  return (
    <>
      <PageHeader title="Alunos" eyebrow="Matrículas e fichas" subtitle="Cadastro, programação semanal e histórico de cada aluno."
        actions={<Link className="btn btn-primary" to="/alunos/novo"><UserPlus aria-hidden="true" />Novo aluno</Link>} />
      <div className="toolbar">
        <div className="search">
          <Search aria-hidden="true" />
          <input className="input" type="search" placeholder="Buscar pelo nome" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar aluno pelo nome" />
        </div>
        <div className="segmented" role="group" aria-label="Situação">
          {['ativos', 'inativos', 'todos'].map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>
          ))}
        </div>
      </div>
      <Async state={state}>
        {() => (
          <div className="card">
            {list.length === 0 ? (
              <EmptyState icon={Users} title={q ? 'Nenhum aluno encontrado' : 'Nenhum aluno nesta lista'}
                action={!q && <Link className="btn btn-primary" to="/alunos/novo">Cadastrar aluno</Link>}>
                {q ? 'Confira a grafia ou limpe a busca.' : null}
              </EmptyState>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th scope="col">Nome</th><th scope="col">Telefone</th><th scope="col">Programação</th><th scope="col">Situação</th></tr></thead>
                  <tbody>
                    {list.map((s) => (
                      <tr key={s.id} className="clickable" onClick={() => navigate(`/alunos/${s.id}`)}>
                        <td>
                          <div className="row" style={{ flexWrap: 'nowrap' }}>
                            <span className="initials" aria-hidden="true">{initialsOf(s.name)}</span>
                            <Link className="row-link" to={`/alunos/${s.id}`} onClick={(e) => e.stopPropagation()}>{s.name}</Link>
                            {((s.active_restrictions?.length ?? 0) > 0 || s.parq_alert) && (
                              <span className={`tag ${(s.parq_alert || s.active_restrictions?.some((r) => r.severity === 'alta')) ? 'tag-danger' : 'tag-warning'}`}>
                                <ShieldAlert aria-hidden="true" />
                                {(s.active_restrictions?.length ?? 0) > 0
                                  ? `${s.active_restrictions.length} ${s.active_restrictions.length === 1 ? 'restrição' : 'restrições'}`
                                  : 'PAR-Q'}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="num muted">{s.phone || '—'}</td>
                        <td>
                          {scheduleSummary(s.schedules)
                            ? <div className="chips-lite">{scheduleSummary(s.schedules).split('  |  ').map((g) => <span key={g} className="token num">{g}</span>)}</div>
                            : <span className="muted">Sem programação</span>}
                        </td>
                        <td>{s.active ? <span className="tag tag-success">Ativo</span> : <span className="tag">Inativo</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Async>
    </>
  );
}
