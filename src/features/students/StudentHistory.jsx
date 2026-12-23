import { useState } from 'react';
import { ClipboardList, Dumbbell, ChevronDown } from 'lucide-react';
import { AttendanceTag, RescheduleTag, EmptyState } from '../../components/ui.jsx';
import { formatDateBR, formatDateTimeBR, WEEKDAYS_SHORT, weekdayOf } from '../../../shared/domain/time.js';
import { summarizeAttendance } from '../../../shared/domain/attendance.js';

export function StudentAttendance({ rows }) {
  const sum = summarizeAttendance(rows);
  if (rows.length === 0) {
    return <div className="card"><EmptyState icon={ClipboardList} title="Sem atendimentos registrados ainda" /></div>;
  }
  return (
    <div className="stack">
      <div className="stats" style={{ gridTemplateColumns: 'repeat(4, 1fr)', marginBottom: 0 }}>
        <div className="stat"><div className="eyebrow">Presenças</div><div className="stat-value">{sum.presente}</div></div>
        <div className="stat"><div className="eyebrow">Faltas</div><div className="stat-value">{sum.falta}</div></div>
        <div className="stat"><div className="eyebrow">Remarcações</div><div className="stat-value">{sum.remarcacoes}</div></div>
        <div className="stat"><div className="eyebrow">Pendentes</div><div className="stat-value">{sum.pendente}</div></div>
      </div>
      <div className="card table-wrap">
        <table className="table">
          <thead><tr><th scope="col">Data</th><th scope="col">Horário</th><th scope="col">Presença</th><th scope="col">Remarcação</th></tr></thead>
          <tbody>
            {rows.map((a) => (
              <tr key={a.id}>
                <td className="num">{WEEKDAYS_SHORT[weekdayOf(a.date)]}, {formatDateBR(a.date)}</td>
                <td className="num">{a.start_time}</td>
                <td><AttendanceTag status={a.attendance} /></td>
                <td><RescheduleTag appt={a} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ExecutionRow({ e }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <button className="list-row" style={{ width: '100%', background: 'none', border: 0, textAlign: 'left' }}
        aria-expanded={open} onClick={() => setOpen(!open)}>
        <div className="grow">
          <div className="strong" style={e.reverted_at ? { textDecoration: 'line-through', color: 'var(--text-muted)' } : undefined}>{e.snapshot.block_name}</div>
          <div className="small muted num">Atendimento de {formatDateBR(e.date)} às {e.start_time} · marcado em {formatDateTimeBR(e.done_at)}</div>
        </div>
        {e.reverted_at && <span className="tag">Desfeito em {formatDateTimeBR(e.reverted_at)}</span>}
        <ChevronDown aria-hidden="true" size={18} style={{ transform: open ? 'rotate(180deg)' : undefined, color: 'var(--text-muted)' }} />
      </button>
      {open && (
        <div style={{ padding: '0 20px 16px' }}>
          <p className="xs muted" style={{ marginBottom: 8 }}>Prescrição registrada no momento da execução:</p>
          <table className="table">
            <thead><tr><th scope="col">Exercício</th><th scope="col">Séries</th><th scope="col">Repetições</th><th scope="col">Carga</th><th scope="col">Descanso</th></tr></thead>
            <tbody>
              {e.snapshot.items.map((it, i) => (
                <tr key={i}><td>{it.exercise_name}</td><td className="num">{it.sets}</td><td className="num">{it.reps}</td><td className="num">{it.load || '—'}</td><td className="num">{it.rest || '—'}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </li>
  );
}

/** Agrupa as marcações por exercício pelo treino e pelo atendimento (RF-10: histórico preservado). */
function groupMarks(marks) {
  const groups = new Map();
  for (const m of marks) {
    const key = `${m.appointment_id}-${m.block_id}`;
    if (!groups.has(key)) {
      groups.set(key, { key, date: m.date, start_time: m.start_time, block_name: m.snapshot.block_name, marks: [] });
    }
    groups.get(key).marks.push(m);
  }
  return [...groups.values()];
}

/** Uma marcação. Desfeita fica riscada e com a data (RN-E5: o registro não some). */
function MarkRow({ m }) {
  const s = m.snapshot;
  const undone = !!m.undone_at;
  return (
    <li className="small" style={undone ? { textDecoration: 'line-through', color: 'var(--text-muted)' } : undefined}>
      <span className="strong">{s.exercise_name}</span> · {s.sets} × {s.reps}{s.load ? ` · ${s.load}` : ''}{' '}
      {undone
        ? <span className="tag">Desfeito em {formatDateTimeBR(m.undone_at)}</span>
        : <span className="tag tag-success">Feito</span>}
    </li>
  );
}

function MarkGroupCard({ group }) {
  return (
    <li className="list-row" style={{ display: 'block' }}>
      <div className="strong">{group.block_name}</div>
      <div className="small muted num">Atendimento de {formatDateBR(group.date)} às {group.start_time}</div>
      <ul style={{ marginTop: 6, paddingLeft: 18 }}>
        {group.marks.map((m) => <MarkRow key={m.uid} m={m} />)}
      </ul>
    </li>
  );
}

/** Histórico do aluno nos dois formatos: marcações por exercício (novo) e treino inteiro (antigo, só leitura). */
export function StudentExecutions({ rows, marks = [] }) {
  if (rows.length === 0 && marks.length === 0) {
    return <div className="card"><EmptyState icon={Dumbbell} title="Nenhum treino marcado como realizado">As marcações feitas no atendimento aparecem aqui.</EmptyState></div>;
  }
  return (
    <div className="stack">
      {marks.length > 0 && (
        <div className="card">
          <ul className="list">{groupMarks(marks).map((g) => <MarkGroupCard key={g.key} group={g} />)}</ul>
        </div>
      )}
      {rows.length > 0 && (
        <div className="card">
          <ul className="list">{rows.map((e) => <ExecutionRow key={e.id} e={e} />)}</ul>
        </div>
      )}
    </div>
  );
}
