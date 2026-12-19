import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, Pencil, Trash2, CalendarDays } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useToast } from '../../components/Toast.jsx';
import { Dialog, ConfirmDialog, EmptyState } from '../../components/ui.jsx';
import { ScheduleForm } from '../agenda/ScheduleForm.jsx';
import { WEEKDAYS, WEEK_ORDER } from '../../../shared/domain/time.js';
import { endTime } from '../../../shared/domain/schedule.js';

export function SchedulePanel({ student, schedules, restrictions = [], onChange }) {
  const [editing, setEditing] = useState(null); // null | 'new' | schedule
  const [removing, setRemoving] = useState(null);
  const toast = useToast();
  const sorted = [...schedules].sort((a, b) => WEEK_ORDER.indexOf(a.weekday) - WEEK_ORDER.indexOf(b.weekday) || a.start_time.localeCompare(b.start_time));

  async function remove() {
    try {
      await api.del(`/schedules/${removing.id}`);
      toast.success('Dia removido da programação. Atendimentos passados continuam no histórico.');
      setRemoving(null);
      onChange();
    } catch (e) { toast.error(e.message); }
  }

  return (
    <section className="card" aria-labelledby="h-prog">
      <div className="card-head">
        <div>
          <h2 id="h-prog">Programação semanal</h2>
          <p className="small muted">{sorted.length} {sorted.length === 1 ? 'treino' : 'treinos'} por semana</p>
        </div>
        {student.active && <button className="btn btn-primary" onClick={() => setEditing('new')}><CalendarPlus aria-hidden="true" />Adicionar dia de treino</button>}
      </div>
      {sorted.length === 0 ? (
        <EmptyState icon={CalendarDays} title="Nenhum dia de treino programado"
          action={student.active && <button className="btn btn-primary" onClick={() => setEditing('new')}>Adicionar dia de treino</button>}>
          {student.active ? 'Defina os dias, horários e treinos do aluno.' : 'Aluno inativo. Reative o cadastro para programar treinos.'}
        </EmptyState>
      ) : (
        <ul className="list">
          {sorted.map((s) => (
            <li key={s.id} className="list-row">
              <div style={{ width: 160 }}>
                <div className="strong">{WEEKDAYS[s.weekday]}</div>
                <div className="small muted num">{s.start_time} – {endTime(s.start_time, s.duration_min)}</div>
              </div>
              <div className="grow row" style={{ gap: 6 }}>
                {s.blocks.length === 0 ? <span className="muted small">Sem treinos definidos</span>
                  : s.blocks.map((b) => <Link key={b.id} to={`/treinos/${b.id}`} className="tag tag-gold" style={{ textDecoration: 'none' }}>{b.name}</Link>)}
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setEditing(s)} aria-label={`Editar ${WEEKDAYS[s.weekday]} ${s.start_time}`}><Pencil aria-hidden="true" />Editar</button>
              <button className="btn btn-ghost btn-sm" onClick={() => setRemoving(s)} aria-label={`Remover ${WEEKDAYS[s.weekday]} ${s.start_time}`}><Trash2 aria-hidden="true" />Remover</button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!editing} onClose={() => setEditing(null)} wide
        title={editing === 'new' ? `Novo dia de treino — ${student.name}` : `Editar ${editing ? WEEKDAYS[editing.weekday]?.toLowerCase() : ''} — ${student.name}`}>
        {editing && (
          <ScheduleForm studentId={student.id} restrictions={restrictions} initial={editing === 'new' ? undefined : editing}
            onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); onChange(); }} />
        )}
      </Dialog>

      <ConfirmDialog open={!!removing} danger title="Remover da programação?" confirmLabel="Remover"
        message={removing && <p>{student.name} deixa de treinar {WEEKDAYS[removing.weekday].toLowerCase()} às {removing.start_time} a partir de hoje. O histórico de atendimentos é mantido.</p>}
        onCancel={() => setRemoving(null)} onConfirm={remove} />
    </section>
  );
}
