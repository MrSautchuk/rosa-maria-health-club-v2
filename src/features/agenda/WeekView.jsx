import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, Plus } from 'lucide-react';
import { useSettings } from '../../lib/settings.jsx';
import { Async, EmptyState, Pips } from '../../components/ui.jsx';
import { WEEKDAYS, WEEK_ORDER, toISODate, weekdayOf, compareTime, minutesOfDay, parseTime } from '../../../shared/domain/time.js';

export function WeekView({ state, onAdd }) {
  const { capacity } = useSettings();
  const todayWd = weekdayOf(toISODate());
  return (
    <Async state={state} rows={8}>
      {(schedules) => {
        if (schedules.length === 0) {
          return <div className="card"><EmptyState title="Agenda vazia" action={<button className="btn btn-primary" onClick={() => onAdd(1, '07:00')}>Adicionar aluno à agenda</button>}>Cadastre a programação dos alunos para montar a semana.</EmptyState></div>;
        }
        const times = [...new Set(schedules.map((s) => s.start_time))].sort(compareTime);
        const cell = (wd, t) => schedules.filter((s) => s.weekday === wd && s.start_time === t);
        // Linha do horário atual: o intervalo que contém o momento presente.
        const nowMin = minutesOfDay();
        const rowNow = times.findIndex((t) => {
          const start = parseTime(t);
          const all = WEEK_ORDER.flatMap((wd) => cell(wd, t));
          const duration = Math.max(60, ...all.map((s) => s.duration_min ?? 60));
          return start <= nowMin && nowMin < start + duration;
        });
        return (
          <div className="stack-sm">
            <div className="table-wrap">
              <div className="week" role="grid" aria-label="Programação semanal">
                <div className="week-head" role="columnheader">Hora</div>
                {WEEK_ORDER.map((wd) => (
                  <div key={wd} role="columnheader" className={`week-head ${wd === todayWd ? 'today' : ''}`}>
                    {WEEKDAYS[wd]}{wd === todayWd ? ' · hoje' : ''}
                  </div>
                ))}
                {times.map((t, row) => (
                  <Fragment key={t}>
                    <div className={`week-time ${row === rowNow ? 'now' : ''}`} role="rowheader">
                      {t}
                      {row === rowNow && <span className="now-tag">agora</span>}
                    </div>
                    {WEEK_ORDER.map((wd) => {
                      const list = cell(wd, t);
                      const state = list.length > capacity ? 'over' : list.length === capacity ? 'full' : '';
                      return (
                        <div key={wd} role="gridcell" className={`week-cell ${state}${wd === todayWd ? ' today-col' : ''}`}>
                          {list.length > 0 && (
                            <span className={`occupancy ${state}`}>
                              <Pips used={list.length} capacity={capacity} over={state === 'over'} />
                              {state === 'over' && <AlertTriangle aria-hidden="true" />}
                              <span className="num">{list.length}/{capacity}</span>
                              {state === 'full' ? ' · cheio' : state === 'over' ? ' · acima do limite' : ''}
                            </span>
                          )}
                          {list.map((s) => (
                            <Link key={s.id} className="slot-chip" to={`/alunos/${s.student_id}?aba=programacao`}>
                              {s.student_name.split(' ').slice(0, 2).join(' ')}
                              <span>{s.blocks.map((b) => b.name).join(' + ') || 'Sem treino'}</span>
                            </Link>
                          ))}
                          {list.length > 0 && list.length < capacity && (
                            <button type="button" className="btn btn-ghost btn-sm week-add"
                              onClick={() => onAdd(wd, t)} aria-label={`Adicionar aluno ${WEEKDAYS[wd]} às ${t}`}><Plus aria-hidden="true" /></button>
                          )}
                        </div>
                      );
                    })}
                  </Fragment>
                ))}
              </div>
            </div>
            <p className="xs muted">Limite padrão: {capacity} alunos por horário (ajustável em Configurações). Horários com conflito de capacidade aparecem destacados.</p>
          </div>
        );
      }}
    </Async>
  );
}
