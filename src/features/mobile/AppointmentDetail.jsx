import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Check, X, RotateCcw, CornerDownRight, Plus } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { api } from '../../lib/api.js';
import { newUid } from '../../lib/uid.js';
import { enqueueOp, removeOp } from '../../lib/sync-outbox.js';
import { attendanceOp, optimisticAttendance } from '../../lib/offline-ops.js';
import { useToast } from '../../components/Toast.jsx';
import { Loading, ErrorState, AttendanceTag, HealthAlertBanner, initialsOf } from '../../components/ui.jsx';
import { SessionFeedbackCard } from '../../components/SessionFeedbackCard.jsx';
import { RescheduleForm } from '../agenda/RescheduleForm.jsx';
import { BlockAccordion } from './BlockAccordion.jsx';
import { formatDateBR, formatDateLong } from '../../../shared/domain/time.js';

export function AppointmentDetail({ id }) {
  const state = useApi(`/appointments/${id}`);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [rescheduling, setRescheduling] = useState(false);
  const a = state.data;

  const back = () => {
    const q = new URLSearchParams();
    q.set('data', params.get('data') ?? a?.date ?? '');
    if (params.get('h') ?? a?.start_time) q.set('h', params.get('h') ?? a.start_time);
    navigate(`/atendimento?${q}`);
  };

  async function setAttendance(status, { undoFrom } = {}) {
    setBusy(true);
    const op = attendanceOp(a, status, { uid: newUid(), now: new Date() });
    enqueueOp(op);
    try {
      const updated = await api.put(`/appointments/${a.id}/attendance`, { status });
      removeOp(op.op_uid);
      state.setData(updated);
      const previous = undoFrom ?? a.attendance;
      const msg = status === 'presente' ? 'Presença registrada.' : status === 'falta' ? 'Falta registrada.' : 'Registro de presença removido.';
      toast.success(msg, undoFrom ? undefined : { action: { label: 'Desfazer', onClick: () => setAttendance(previous, { undoFrom: status }) } });
    } catch (e) {
      if (e.status === 0) {
        state.setData(optimisticAttendance(a, status));
        toast.announce('Presença salva no celular. Envia sozinha quando tiver internet.');
      } else {
        removeOp(op.op_uid);
        toast.error(e.message);
      }
    } finally { setBusy(false); }
  }

  const toggle = (status) => setAttendance(a.attendance === status ? 'pendente' : status);

  return (
    <>
      <header className="m-head">
        <div className="m-sub-head">
          <button className="m-icon-btn" onClick={back} aria-label="Voltar para o horário"><ChevronLeft /></button>
          {a && <span className="initials" aria-hidden="true">{initialsOf(a.student_name)}</span>}
          <div className="grow">
            <div className="m-sub-title">{a?.student_name ?? 'Atendimento'}</div>
            {a && <div className="m-slot-meta" style={{ marginTop: 2, justifyContent: 'flex-start' }}>{formatDateLong(a.date)} · {a.start_time}–{a.end_time}</div>}
          </div>
        </div>
      </header>

      <main className="m-body">
        {!a ? (state.error ? <ErrorState error={state.error} onRetry={state.reload} /> : <Loading rows={5} />) : (
          <>
            <HealthAlertBanner restrictions={a.student_restrictions} parqAlert={a.student_parq_alert} />
            {a.kind === 'remarcacao' && (
              <div className="notice notice-info">
                <CornerDownRight aria-hidden="true" />
                <span><strong>Remarcação.</strong> Não é o horário regular do aluno. Repõe a falta de {formatDateBR(a.origin_date)} às {a.origin_time}.</span>
              </div>
            )}

            <section className="m-section" aria-labelledby="h-presenca">
              <span id="h-presenca" className="eyebrow">Presença</span>
              <div className="m-attendance">
                <button className="m-toggle present" aria-pressed={a.attendance === 'presente'} disabled={busy || !!a.rescheduled_id}
                  onClick={() => toggle('presente')}><Check aria-hidden="true" />Presente</button>
                <button className="m-toggle absent" aria-pressed={a.attendance === 'falta'} disabled={busy || !!a.rescheduled_id}
                  onClick={() => toggle('falta')}><X aria-hidden="true" strokeWidth={3} />Falta</button>
              </div>
              <p className="xs muted" style={{ marginTop: 8 }}>
                {a.attendance === 'pendente' ? 'Ainda sem registro. A presença é independente da conclusão do treino.'
                  : <>Situação atual: <AttendanceTag status={a.attendance} /> {!a.rescheduled_id && 'Toque novamente para limpar.'}</>}
              </p>

              {a.attendance === 'falta' && (
                a.rescheduled_id ? (
                  <div className="notice notice-info" style={{ marginTop: 12 }}>
                    <RotateCcw aria-hidden="true" />
                    <span>Remarcado para <strong>{formatDateBR(a.rescheduled_date)} às {a.rescheduled_time}</strong>. A falta original fica registrada.</span>
                  </div>
                ) : rescheduling ? (
                  <div className="card card-pad" style={{ marginTop: 12 }}>
                    <RescheduleForm appt={a} onCancel={() => setRescheduling(false)}
                      onDone={() => { setRescheduling(false); state.reload({ silent: true }); }} />
                  </div>
                ) : (
                  <button className="btn btn-secondary btn-lg btn-block" style={{ marginTop: 12 }} onClick={() => setRescheduling(true)}>
                    <RotateCcw aria-hidden="true" />Remarcar este atendimento
                  </button>
                )
              )}
            </section>

            <section className="m-section" aria-labelledby="h-treino">
              <span id="h-treino" className="eyebrow">Treino do dia</span>
              {a.blocks.length === 0 ? (
                <p className="muted">Nenhum treino definido para este dia. Ajuste a programação no computador.</p>
              ) : a.blocks.map((b) => (
                <BlockAccordion key={b.id} block={b} appt={a} defaultOpen={a.blocks.length === 1} onChange={(updated) => state.setData(updated)} />
              ))}
            </section>

            <section className="m-section" aria-label="Avaliação física">
              <Link className="btn btn-secondary btn-lg btn-block" to={`/atendimento/${a.id}/avaliacao`}>
                <Plus aria-hidden="true" />Lançar avaliação
              </Link>
            </section>

            {a.attendance !== 'falta' && (
              <section className="m-section" aria-label="Feedback da sessão">
                <SessionFeedbackCard appt={a} onChange={(updated) => state.setData(updated)} />
              </section>
            )}
          </>
        )}
      </main>
    </>
  );
}
