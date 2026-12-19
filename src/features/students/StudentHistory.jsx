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
          <thead><tr><th>Data</th><th>Horário</th><th>Presença</th><th>Remarcação</th></tr></thead>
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
            <thead><tr><th>Exercício</th><th>Séries</th><th>Repetições</th><th>Carga</th><th>Descanso</th></tr></thead>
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

export function StudentExecutions({ rows }) {
  if (rows.length === 0) {
    return <div className="card"><EmptyState icon={Dumbbell} title="Nenhum treino marcado como realizado">As marcações feitas no atendimento aparecem aqui.</EmptyState></div>;
  }
  return (
    <div className="card">
      <ul className="list">{rows.map((e) => <ExecutionRow key={e.id} e={e} />)}</ul>
    </div>
  );
}
