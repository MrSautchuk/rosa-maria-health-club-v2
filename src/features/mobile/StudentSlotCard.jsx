import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, ChevronRight, CornerDownRight, RotateCcw, ShieldAlert, X } from 'lucide-react';
import { api } from '../../lib/api.js';
import { newUid } from '../../lib/uid.js';
import { enqueueOp, removeOp } from '../../lib/sync-outbox.js';
import { attendanceOp, optimisticAttendance } from '../../lib/offline-ops.js';
import { useToast } from '../../components/Toast.jsx';
import { AttendanceTag, HealthAlertBanner, RescheduleTag, initialsOf } from '../../components/ui.jsx';
import { ProgressTag } from '../../components/ProgressTag.jsx';
import { SessionFeedbackCard, painTagClass } from '../../components/SessionFeedbackCard.jsx';
import { BlockAccordion } from './BlockAccordion.jsx';
import { formatDateBR } from '../../../shared/domain/time.js';

export function StudentSlotCard({ appt, date, slotTime, isOpen, onToggle, onChange }) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const panelId = useId();

  const restrictions = appt.student_restrictions ?? [];
  const hasHealthAlert = restrictions.length > 0 || appt.student_parq_alert;
  const hasHighAlert = appt.student_parq_alert || restrictions.some((r) => r.severity === 'alta');
  const detailUrl = `/atendimento/${appt.id}?data=${date}&h=${slotTime}`;

  async function setAttendance(status, { undoFrom } = {}) {
    setBusy(true);
    const op = attendanceOp(appt, status, { uid: newUid(), now: new Date() });
    enqueueOp(op);
    try {
      const updated = await api.put(`/appointments/${appt.id}/attendance`, { status });
      removeOp(op.op_uid);
      onChange(updated);
      const previous = undoFrom ?? appt.attendance;
      const msg = status === 'presente'
        ? `${appt.student_name}: presença registrada.`
        : status === 'falta'
          ? `${appt.student_name}: falta registrada.`
          : 'Registro de presença removido.';
      toast.success(msg, undoFrom ? undefined : {
        action: { label: 'Desfazer', onClick: () => setAttendance(previous, { undoFrom: status }) },
      });
    } catch (e) {
      if (e.status === 0) {
        onChange(optimisticAttendance(appt, status));
        toast.announce(`${appt.student_name}: presença salva no celular. Envia sozinha quando tiver internet.`);
      } else {
        removeOp(op.op_uid);
        toast.error(e.message);
      }
    } finally {
      setBusy(false);
    }
  }

  const toggleAttendance = (status) => setAttendance(appt.attendance === status ? 'pendente' : status);

  return (
    <article className={`m-student ${isOpen ? 'is-open' : ''} ${appt.attendance === 'falta' ? 'absent' : ''}`}>
      <button
        type="button"
        className="m-student-head"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span className="initials" aria-hidden="true">{initialsOf(appt.student_name)}</span>
        <div className="grow">
          <div className="m-card-name">{appt.student_name}</div>
          <div className="m-card-blocks">{appt.blocks.map((b) => b.name).join(' · ') || 'Sem treino definido'}</div>
          <div className="m-card-tags">
            <AttendanceTag status={appt.attendance} />
            {appt.attendance !== 'falta' && (
              <ProgressTag blocks={appt.blocks} />
            )}
            {hasHealthAlert && (
              <span className={`tag ${hasHighAlert ? 'tag-danger' : 'tag-warning'}`}>
                <ShieldAlert aria-hidden="true" />
                {restrictions.length > 0
                  ? `${restrictions.length} ${restrictions.length === 1 ? 'restrição' : 'restrições'}`
                  : 'PAR-Q atenção'}
              </span>
            )}
            <RescheduleTag appt={appt} short />
            {appt.attendance !== 'falta' && appt.feedback?.rpe != null && (
              <span className="tag tag-gold">RPE {appt.feedback.rpe}</span>
            )}
            {appt.attendance !== 'falta' && appt.feedback?.pain_level && appt.feedback.pain_level !== 'nenhuma' && (
              <span className={`tag ${painTagClass(appt.feedback.pain_level)}`}>
                Dor {appt.feedback.pain_level}
              </span>
            )}
          </div>
        </div>
        <ChevronDown className="chev" aria-hidden="true" />
      </button>

      {isOpen && (
        <div id={panelId} className="m-student-body">
          <HealthAlertBanner restrictions={restrictions} parqAlert={appt.student_parq_alert} />
          {appt.kind === 'remarcacao' && (
            <div className="notice notice-info">
              <CornerDownRight aria-hidden="true" />
              <span>
                <strong>Remarcação.</strong> Repõe a falta de {formatDateBR(appt.origin_date)} às {appt.origin_time}.
              </span>
            </div>
          )}

          <div>
            <div className="m-student-section-label">Presença</div>
            <div className="m-student-attendance">
              <button
                type="button"
                className="m-toggle m-toggle-sm present"
                aria-pressed={appt.attendance === 'presente'}
                disabled={busy || !!appt.rescheduled_id}
                onClick={() => toggleAttendance('presente')}
              >
                <Check aria-hidden="true" />Presente
              </button>
              <button
                type="button"
                className="m-toggle m-toggle-sm absent"
                aria-pressed={appt.attendance === 'falta'}
                disabled={busy || !!appt.rescheduled_id}
                onClick={() => toggleAttendance('falta')}
              >
                <X aria-hidden="true" strokeWidth={3} />Falta
              </button>
            </div>
            {appt.attendance === 'falta' && (
              appt.rescheduled_id ? (
                <div className="notice notice-info" style={{ marginTop: 8 }}>
                  <RotateCcw aria-hidden="true" />
                  <span>
                    Remarcado para <strong>{formatDateBR(appt.rescheduled_date)} às {appt.rescheduled_time}</strong>.
                  </span>
                </div>
              ) : (
                <Link to={detailUrl} className="btn btn-secondary btn-sm btn-block" style={{ marginTop: 8 }}>
                  <RotateCcw aria-hidden="true" />Remarcar atendimento
                </Link>
              )
            )}
          </div>

          <div>
            <div className="m-student-section-label">Treino do dia</div>
            {appt.blocks.length === 0 ? (
              <p className="small muted">Nenhum treino definido para este dia.</p>
            ) : (
              <div className="m-student-blocks">
                {appt.blocks.map((b) => (
                  <BlockAccordion
                    key={b.id}
                    block={b}
                    appt={appt}
                    defaultOpen={appt.blocks.length === 1}
                    onChange={onChange}
                  />
                ))}
              </div>
            )}
          </div>

          {appt.attendance !== 'falta' && (
            <SessionFeedbackCard appt={appt} onChange={onChange} />
          )}

          <Link to={detailUrl} className="m-student-detail-link">
            Abrir ficha completa<ChevronRight aria-hidden="true" />
          </Link>
        </div>
      )}
    </article>
  );
}
