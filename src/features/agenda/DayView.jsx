import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Check, X, RotateCcw, CalendarX } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { api } from '../../lib/api.js';
import { useToast } from '../../components/Toast.jsx';
import { Async, AttendanceTag, RescheduleTag, ExecutionTag, EmptyState, Dialog, Pips } from '../../components/ui.jsx';
import { RescheduleForm } from './RescheduleForm.jsx';
import { addDays, formatDateLong, toISODate } from '../../../shared/domain/time.js';

export function DayView({ date, onDate }) {
  const state = useApi(`/day?date=${date}`);
  const toast = useToast();
  const [rescheduling, setRescheduling] = useState(null);

  async function setAttendance(a, status) {
    try {
      await api.put(`/appointments/${a.id}/attendance`, { status });
      toast.success(status === 'presente' ? `Presença de ${a.student_name} registrada.` : status === 'falta' ? `Falta de ${a.student_name} registrada.` : 'Registro de presença limpo.');
      state.reload({ silent: true });
    } catch (e) { toast.error(e.message); }
  }

  return (
    <div className="stack">
      <div className="row">
        <button className="btn btn-secondary btn-icon" onClick={() => onDate(addDays(date, -1))} aria-label="Dia anterior"><ChevronLeft /></button>
        <input type="date" className="input num" style={{ width: 170 }} value={date} onChange={(e) => e.target.value && onDate(e.target.value)} aria-label="Data" />
        <button className="btn btn-secondary btn-icon" onClick={() => onDate(addDays(date, 1))} aria-label="Próximo dia"><ChevronRight /></button>
        <h2 style={{ marginLeft: 8 }}>{formatDateLong(date)}</h2>
        {date !== toISODate() && <button className="btn btn-ghost btn-sm" onClick={() => onDate(toISODate())}>Hoje</button>}
      </div>
      <Async state={state} rows={6}>
        {(day) => (
          <div className="card">
            {day.slots.length === 0 ? (
              <EmptyState icon={CalendarX} title="Nenhum atendimento neste dia" />
            ) : day.slots.map((s) => (
              <section key={s.start_time} className="day-slot" aria-label={`Horário ${s.start_time}`}>
                <div>
                  <div className="time">{s.start_time}</div>
                  <div className="small muted num">até {s.end_time}</div>
                  <div className={`occupancy ${s.occupancy > s.capacity ? 'over' : ''}`}>
                    <Pips used={s.occupancy} capacity={s.capacity} over={s.occupancy > s.capacity} />
                    <span className="num">{s.occupancy}/{s.capacity} alunos</span>
                  </div>
                </div>
                <div>
                  {s.appointments.map((a) => (
                    <div key={a.id} className={`appt-row ${a.attendance === 'falta' ? 'absent' : ''}`}>
                      <Link className="row-link appt-name" to={`/alunos/${a.student_id}?aba=frequencia`}>{a.student_name}</Link>
                      <div className="appt-tags">
                        <AttendanceTag status={a.attendance} />
                        <RescheduleTag appt={a} />
                        <ExecutionTag done={a.blocks.filter((b) => b.execution).length} total={a.blocks.length} />
                      </div>
                      <span className="grow" />
                      <div className="appt-actions" role="group" aria-label={`Ações de ${a.student_name}`}>
                        {a.attendance !== 'presente' && !a.rescheduled_id && (
                          <button className="btn btn-ghost btn-sm" onClick={() => setAttendance(a, 'presente')}><Check aria-hidden="true" />Presente</button>
                        )}
                        {a.attendance !== 'falta' && (
                          <button className="btn btn-ghost btn-sm" onClick={() => setAttendance(a, 'falta')}><X aria-hidden="true" />Falta</button>
                        )}
                        {a.attendance === 'falta' && !a.rescheduled_id && (
                          <button className="btn btn-ghost btn-sm" onClick={() => setRescheduling(a)}><RotateCcw aria-hidden="true" />Remarcar</button>
                        )}
                        <Link className="btn btn-ghost btn-sm" to={`/atendimento/${a.id}?data=${date}&h=${a.start_time}`}>Abrir</Link>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </Async>
      <Dialog open={!!rescheduling} onClose={() => setRescheduling(null)} title={rescheduling ? `Remarcar ${rescheduling.student_name}` : ''}>
        {rescheduling && (
          <RescheduleForm appt={rescheduling} onCancel={() => setRescheduling(null)}
            onDone={() => { setRescheduling(null); state.reload({ silent: true }); }} />
        )}
      </Dialog>
    </div>
  );
}
