import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarPlus } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { PageHeader, Dialog } from '../../components/ui.jsx';
import { ScheduleForm } from './ScheduleForm.jsx';
import { WeekView } from './WeekView.jsx';
import { DayView } from './DayView.jsx';
import { toISODate } from '../../../shared/domain/time.js';

export function AgendaPage() {
  const [params, setParams] = useSearchParams();
  const view = params.get('vista') === 'dia' ? 'dia' : 'semana';
  const date = params.get('data') ?? toISODate();
  const schedules = useApi('/schedules');
  const students = useApi('/students');
  const [adding, setAdding] = useState(null);

  const setView = (v) => setParams(v === 'dia' ? { vista: 'dia', data: date } : {}, { replace: true });

  return (
    <>
      <PageHeader title="Agenda" eyebrow="Programação dos atendimentos"
        subtitle={view === 'semana'
          ? 'Programação recorrente por dia da semana e horário.'
          : 'Atendimentos do dia, com presença, faltas e remarcações.'}
        actions={<>
          <div className="segmented" role="group" aria-label="Visualização">
            <button type="button" aria-pressed={view === 'semana'} onClick={() => setView('semana')}>Semana</button>
            <button type="button" aria-pressed={view === 'dia'} onClick={() => setView('dia')}>Dia</button>
          </div>
          <button className="btn btn-primary" onClick={() => setAdding({})}><CalendarPlus aria-hidden="true" />Adicionar à agenda</button>
        </>} />

      {view === 'semana'
        ? <WeekView state={schedules} onAdd={(weekday, start_time) => setAdding({ weekday, start_time })} />
        : <DayView date={date} onDate={(d) => setParams({ vista: 'dia', data: d }, { replace: true })} />}

      <Dialog open={!!adding} onClose={() => setAdding(null)} title="Adicionar aluno à agenda" wide>
        {adding && (
          <ScheduleForm students={students.data ?? []} initial={adding.weekday != null ? adding : undefined}
            onCancel={() => setAdding(null)}
            onSaved={() => { setAdding(null); schedules.reload({ silent: true }); }} />
        )}
      </Dialog>
    </>
  );
}
