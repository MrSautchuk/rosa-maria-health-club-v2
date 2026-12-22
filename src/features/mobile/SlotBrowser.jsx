import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, CalendarClock, LogOut } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { useAuth } from '../../lib/auth.jsx';
import {
  Monogram, Pips, Loading, ErrorState, EmptyState,
} from '../../components/ui.jsx';
import { StudentSlotCard } from './StudentSlotCard.jsx';
import { AdminAtalho } from '../admin/AdminAtalho.jsx';
import { countsTowardCapacity } from '../../../shared/domain/attendance.js';
import { selectCurrentSlot } from '../../../shared/domain/schedule.js';
import { toISODate, addDays, formatDateLong, minutesOfDay, parseTime } from '../../../shared/domain/time.js';

const SWIPE_MIN = 56;

function slotState(slot, date) {
  const today = toISODate();
  if (date !== today) return null;
  const now = minutesOfDay();
  const start = parseTime(slot.start_time);
  if (now >= start && now < start + slot.duration_min) return { label: 'Em andamento', muted: false };
  if (now < start) return { label: 'Próximo', muted: false };
  return { label: 'Encerrado', muted: true };
}

export function SlotBrowser() {
  const { logout } = useAuth();
  const [params, setParams] = useSearchParams();
  const date = params.get('data') ?? toISODate();
  const h = params.get('h');
  const day = useApi(`/day?date=${date}`);
  const slots = day.data?.date === date ? day.data.slots : null;

  const index = useMemo(() => {
    if (!slots) return null;
    if (h === 'nenhum') return -1;
    if (h) {
      const i = slots.findIndex((s) => s.start_time === h);
      if (i !== -1) return i;
    }
    if (slots.length === 0) return -1;
    return date === toISODate() ? selectCurrentSlot(slots, minutesOfDay()).index : 0;
  }, [slots, h, date]);

  const go = (patch) => setParams({ data: date, ...(h ? { h } : {}), ...patch }, { replace: true });
  const selectIndex = (i) => { if (slots?.[i]) go({ h: slots[i].start_time }); };
  const prev = () => (index === -1 ? selectIndex(slots.length - 1) : selectIndex(index - 1));
  const next = () => { if (index >= 0) selectIndex(index + 1); };
  const changeDay = (d) => setParams({ data: d }, { replace: true });

  const [dir, setDir] = useState('next');
  const [openApptId, setOpenApptId] = useState(null);
  const step = (d) => { setDir(d); (d === 'next' ? next : prev)(); };
  const jump = (i) => {
    if (!slots?.[i] || i === index) return;
    setDir(i > index ? 'next' : 'prev');
    selectIndex(i);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest('input, textarea, select')) return;
      if (e.key === 'ArrowLeft') step('prev');
      if (e.key === 'ArrowRight') step('next');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const touch = useRef(null);
  const onPointerDown = (e) => {
    if (e.pointerType !== 'mouse' && !e.target.closest('input, textarea, select')) {
      touch.current = { x: e.clientX, y: e.clientY };
    }
  };
  const onPointerUp = (e) => {
    const t = touch.current;
    touch.current = null;
    if (!t || !slots) return;
    const dx = e.clientX - t.x;
    const dy = e.clientY - t.y;
    if (Math.abs(dx) > SWIPE_MIN && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 'next' : 'prev');
  };

  const slot = slots && index >= 0 ? slots[index] : null;
  useEffect(() => {
    setOpenApptId(null);
  }, [date, slot?.start_time]);

  function replaceAppointment(updated) {
    day.setData((prevData) => {
      if (!prevData) return prevData;
      return {
        ...prevData,
        slots: prevData.slots.map((s) => {
          if (!s.appointments.some((a) => a.id === updated.id)) return s;
          const appointments = s.appointments.map((a) => (a.id === updated.id ? updated : a));
          return {
            ...s,
            appointments,
            occupancy: appointments.filter(countsTowardCapacity).length,
          };
        }),
      };
    });
  }

  const state = slot && slotState(slot, date);
  const isToday = date === toISODate();

  return (
    <>
      <header className="m-head" onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
        <div className="m-topbar">
          <Monogram size={32} />
          <div className="m-day-pill">
            <button className="m-icon-btn" style={{ width: 34, height: 34 }} onClick={() => changeDay(addDays(date, -1))} aria-label="Dia anterior"><ChevronLeft /></button>
            <button className="m-icon-btn m-day-label" style={{ width: 'auto', height: 34, padding: '0 8px', borderRadius: 'var(--r-pill)' }}
              onClick={() => changeDay(toISODate())} aria-label={isToday ? 'Hoje' : 'Voltar para hoje'}>
              {isToday ? `Hoje · ${formatDateLong(date).split(', ')[1]}` : formatDateLong(date)}
            </button>
            <button className="m-icon-btn" style={{ width: 34, height: 34 }} onClick={() => changeDay(addDays(date, 1))} aria-label="Próximo dia"><ChevronRight /></button>
          </div>
          <AdminAtalho />
          <button type="button" className="m-icon-btn" onClick={logout} aria-label="Sair" title="Sair">
            <LogOut />
          </button>
        </div>

        {slots && slots.length > 0 && (
          <>
            <div className="m-slot-card">
              <div className="m-slot-nav">
                <button className="m-icon-btn" onClick={() => step('prev')} disabled={index === 0} aria-label="Horário anterior"><ChevronLeft /></button>
                <div className="m-slot" aria-live="polite">
                  {slot ? (
                    <>
                      <div className="m-slot-time">{slot.start_time}</div>
                      <div className="m-slot-meta">
                        <span>até {slot.end_time}</span>
                        <Pips used={slot.occupancy} capacity={slot.capacity} />
                        <span>{slot.occupancy}/{slot.capacity}</span>
                      </div>
                      {state && <div className={`m-slot-state ${state.muted ? 'muted' : ''}`}>{state.label}</div>}
                    </>
                  ) : (
                    <>
                      <div className="m-slot-time" style={{ fontSize: 'var(--fs-xl)' }}>Sem mais horários</div>
                      <div className="m-slot-meta">Os atendimentos de hoje terminaram</div>
                    </>
                  )}
                </div>
                <button className="m-icon-btn" onClick={() => step('next')} disabled={index === -1 || index >= slots.length - 1} aria-label="Próximo horário"><ChevronRight /></button>
              </div>
            </div>
            <div className="m-dots" role="tablist" aria-label="Horários do dia">
              {slots.map((s, i) => (
                <button key={s.start_time} className="m-dot" role="tab" aria-current={i === index} aria-selected={i === index}
                  aria-label={`Horário ${s.start_time}`} onClick={() => jump(i)} />
              ))}
            </div>
          </>
        )}
      </header>

      <main className="m-body" onPointerDown={onPointerDown} onPointerUp={onPointerUp}>
        {!slots && day.error ? <ErrorState error={day.error} onRetry={day.reload} />
          : !slots ? <Loading rows={4} />
            : slots.length === 0 ? (
              <EmptyState icon={CalendarClock} title="Nenhum atendimento neste dia"
                action={<button className="btn btn-secondary btn-lg" onClick={() => changeDay(addDays(date, 1))}>Ver o próximo dia</button>} />
            ) : !slot ? (
              <EmptyState icon={CalendarClock} title="Não há mais atendimentos hoje"
                action={<div className="stack-sm">
                  <button className="btn btn-secondary btn-lg" onClick={() => selectIndex(slots.length - 1)}>Ver o último horário ({slots.at(-1).start_time})</button>
                  <button className="btn btn-ghost btn-lg" onClick={() => changeDay(addDays(date, 1))}>Ver amanhã</button>
                </div>}>
                Use as setas ou deslize para consultar outros horários.
              </EmptyState>
            ) : (
              <div key={slot.start_time} className="m-page" data-dir={dir}>
                {slot.appointments.map((a) => (
                  <StudentSlotCard
                    key={a.id}
                    appt={a}
                    date={date}
                    slotTime={slot.start_time}
                    isOpen={openApptId === a.id}
                    onToggle={() => setOpenApptId((cur) => (cur === a.id ? null : a.id))}
                    onChange={replaceAppointment}
                  />
                ))}
                <p className="xs muted" style={{ textAlign: 'center', marginTop: 16 }}>Deslize para os lados para trocar de horário</p>
              </div>
            )}
      </main>
    </>
  );
}
