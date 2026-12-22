// Tela "Faltou, remarcar?" (W11, RF-18, CA-18.2 a CA-18.4): 3 melhores horários no topo e a agenda
// dos 7 dias com lotado/livre em texto. Remarcar cria a remarcação e o aviso some; "Não vai remarcar"
// dispensa o aviso (a falta continua no histórico).
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { useToast } from '../../components/Toast.jsx';
import { Async, ConfirmDialog, PageHeader } from '../../components/ui.jsx';
import {
  absenceLine, shortDay, REASON_TEXT, occupancyText, crowdedBody, doneText, SUGGESTION_CARDS,
} from './reschedule-texts.js';
import { undoDismissAction } from '../notifications/undo-dismiss.js';
import '../../styles/reschedule.css';

const DISMISS_TEXT = {
  link: 'Não vai remarcar',
  title: 'Dispensar este aviso?',
  body: 'Dispensar este aviso? A falta continua no histórico.',
  confirm: 'Dispensar',
  back: 'Voltar',
  done: 'Aviso dispensado.',
};

function SuggestionCard({ s, primary, busy, onPick }) {
  const occ = occupancyText(s.occupancy, s.capacity);
  return (
    <li className={`resch-card ${primary ? 'is-primary' : ''}`}>
      <div className="stack-sm grow">
        <p className="resch-card-day">{shortDay(s.date)} · {s.start_time}</p>
        <p className="small muted">{REASON_TEXT[s.reason]}</p>
        <p className={`resch-occ ${occ.full ? 'is-full' : 'is-free'}`}>
          <span aria-hidden="true">{occ.visible}</span>
          <span className="sr-only">{occ.spoken}</span>
        </p>
      </div>
      <button type="button" className={`btn ${primary ? 'btn-primary' : 'btn-secondary'}`} disabled={busy}
        aria-label={`Remarcar aqui: ${shortDay(s.date)} às ${s.start_time}`} onClick={() => onPick(s)}>
        {busy ? 'Remarcando…' : 'Remarcar aqui'}
      </button>
    </li>
  );
}

function AgendaGrid({ days, original, busy, onPick }) {
  return (
    <div className="resch-grid">
      {days.map((day) => (
        <section key={day.date} className="resch-day" aria-label={shortDay(day.date)}>
          <h3 className="resch-day-title">{shortDay(day.date)}</h3>
          <ul className="resch-slots">
            {day.slots.map((slot) => {
              const occ = occupancyText(slot.occupancy, slot.capacity);
              const isOriginal = day.date === original.date && slot.start_time === original.start_time;
              return (
                <li key={slot.start_time}>
                  <button type="button" className={`resch-slot ${occ.full ? 'is-full' : 'is-free'}`}
                    disabled={busy || isOriginal}
                    aria-label={`${slot.start_time} às ${slot.end_time}. ${occ.spoken}${isOriginal ? '. Horário da falta' : ''}`}
                    onClick={() => onPick({ ...slot, date: day.date })}>
                    <span className="num">{slot.start_time}</span>
                    <span aria-hidden="true" className="small">{occ.visible}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function ReschedulePage() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const appt = useApi(`/appointments/${appointmentId}`);
  const sug = useApi(`/appointments/${appointmentId}/reschedule-suggestions`);
  const [busy, setBusy] = useState(false);
  const [crowded, setCrowded] = useState(null);
  const [dismissing, setDismissing] = useState(false);
  const [formError, setFormError] = useState(null);

  async function remark(slot, force = false) {
    setBusy(true);
    setFormError(null);
    try {
      await api.post(`/appointments/${appointmentId}/reschedule`, {
        date: slot.date, start_time: slot.start_time, duration_min: slot.duration_min, force,
      });
      toast.success(doneText(appt.data?.student_name ?? '', slot.date, slot.start_time));
      navigate('/avisos');
    } catch (err) {
      if (err.code === 'CAPACITY') setCrowded(slot);
      else setFormError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function pick(slot) {
    if (slot.occupancy >= slot.capacity) setCrowded(slot);
    else remark(slot);
  }

  async function dismiss() {
    setBusy(true);
    setFormError(null);
    try {
      const open = await api.get('/notifications?status=open');
      const notice = open.items.find((n) => n.kind === 'absence' && n.ref_id === String(appointmentId));
      if (notice) await api.post(`/notifications/${notice.id}/dismiss`);
      const action = notice ? undoDismissAction({ post: (url) => api.post(url), toast }, notice) : undefined;
      toast.success(DISMISS_TEXT.done, { action });
      navigate('/avisos');
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
      setDismissing(false);
    }
  }

  const a = appt.data;
  const title = a ? `${a.student_name} faltou, remarcar?` : 'Faltou, remarcar?';

  return (
    <div className="stack">
      <PageHeader title={title} subtitle={a ? absenceLine(a.date, a.start_time) : undefined}
        back={{ to: '/avisos', label: 'Avisos' }} />
      {formError && <div className="notice notice-danger" role="alert"><AlertTriangle aria-hidden="true" />{formError}</div>}
      <Async state={sug} rows={4}>
        {(data) => {
          const days = data.days ?? [];
          const original = { date: a?.date, start_time: a?.start_time };
          return (
            <>
              <section className="stack-sm" aria-labelledby="resch-best">
                <h2 id="resch-best" className="notice-section-title">Melhores horários</h2>
                {data.suggestions.length === 0 ? (
                  <p>Nenhum horário com vaga nos próximos 7 dias. Escolha um horário lotado na agenda ou deixe para depois.</p>
                ) : (
                  <ul className="resch-cards">
                    {data.suggestions.slice(0, SUGGESTION_CARDS).map((s, i) => (
                      <SuggestionCard key={`${s.date}-${s.start_time}`} s={s} primary={i === 0}
                        busy={busy} onPick={pick} />
                    ))}
                  </ul>
                )}
              </section>
              <section className="stack-sm" aria-labelledby="resch-agenda">
                <h2 id="resch-agenda" className="notice-section-title">Ou escolha na agenda dos próximos 7 dias</h2>
                <AgendaGrid days={days} original={original} busy={busy} onPick={pick} />
              </section>
              <p className="resch-dismiss">
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDismissing(true)}>
                  {DISMISS_TEXT.link}
                </button>
              </p>
            </>
          );
        }}
      </Async>
      <ConfirmDialog open={!!crowded} title="Horário lotado"
        message={crowded ? crowdedBody(crowded.date, crowded.start_time, crowded.occupancy) : ''}
        confirmLabel="Remarcar mesmo assim" cancelLabel="Escolher outro" busy={busy}
        onCancel={() => setCrowded(null)} onConfirm={() => { const s = crowded; setCrowded(null); remark(s, true); }} />
      <ConfirmDialog open={dismissing} title={DISMISS_TEXT.title} message={DISMISS_TEXT.body}
        confirmLabel={DISMISS_TEXT.confirm} cancelLabel={DISMISS_TEXT.back} busy={busy}
        onCancel={() => setDismissing(false)} onConfirm={dismiss} />
    </div>
  );
}
