// Tela "Marcação para conferir" (W10, RF-12, CA-12.2, CA-17.3; rota /conflitos e /conflitos/:id).
// Mostra as duas versões lado a lado; a Rosa mantém a que valeu ou troca pela outra. Textos: T-10.
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeftRight, CircleCheck } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { useToast } from '../../components/Toast.jsx';
import { Async, EmptyState, PageHeader } from '../../components/ui.jsx';
import { CONFLICT_TEXT, rejectReason, shortDate } from '../../../shared/domain/conflict-texts.js';
import { VersionCard, formatWhen } from './VersionCard.jsx';
import '../../styles/conflicts.css';

/** Cabeçalho do registro: aluno e data/hora do atendimento, quando houver. */
function AppointmentLine({ conflict }) {
  if (!conflict.appointment_date) return null;
  return (
    <p className="conflict-context">
      {conflict.student_name ? `${conflict.student_name} · ` : ''}
      {shortDate(conflict.appointment_date)} às {conflict.appointment_time}
    </p>
  );
}

/** Recusada (T-10.8): um cartão só, com "Entendi" (conferir = manter o que ficou). */
function RejectedView({ conflict, busy, onConfirm }) {
  return (
    <section className="stack-sm" aria-labelledby="conflict-rejected-title">
      <h2 id="conflict-rejected-title" className="sr-only">{CONFLICT_TEXT.noticeRejected}</h2>
      <p className="conflict-explain" role="status">
        {CONFLICT_TEXT.rejected(rejectReason(conflict.error_code))}
      </p>
      <p className="conflict-code">Cód. de erro {conflict.error_code}</p>
      <p className="conflict-context">Feita no celular ({conflict.device.device_name ?? 'Celular'}) · {formatWhen(conflict.device.changed_at)}</p>
      <div className="conflict-actions">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => onConfirm('keep')}>
          {CONFLICT_TEXT.rejectedOk}
        </button>
      </div>
    </section>
  );
}

/** Duas versões e as duas escolhas (T-10.4). "Trocar" fica desabilitada com o motivo quando a regra não deixa. */
function ComparisonView({ conflict, busy, onConfirm }) {
  const deviceWins = conflict.winner === 'device';
  const serverCurrent = !deviceWins;
  const swapDisabled = !conflict.can_swap;
  return (
    <section className="stack-sm" aria-label={CONFLICT_TEXT.pageTitle}>
      <p className="conflict-explain">{CONFLICT_TEXT.explain}</p>
      <AppointmentLine conflict={conflict} />
      <div className="version-pair">
        <VersionCard side="server" version={conflict.server} current={serverCurrent}
          heading={serverCurrent ? CONFLICT_TEXT.valuing : CONFLICT_TEXT.other} />
        <VersionCard side="device" version={conflict.device} current={deviceWins}
          heading={deviceWins ? CONFLICT_TEXT.valuing : CONFLICT_TEXT.other} />
      </div>
      {swapDisabled && conflict.swap_blocked_reason && (
        <p className="conflict-blocked" id="conflict-swap-reason">{conflict.swap_blocked_reason}</p>
      )}
      <div className="conflict-actions">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => onConfirm('keep')}>
          {CONFLICT_TEXT.keep}
        </button>
        <button type="button" className="btn btn-secondary" disabled={busy}
          aria-disabled={swapDisabled || undefined}
          aria-describedby={swapDisabled ? 'conflict-swap-reason' : undefined}
          onClick={() => { if (!swapDisabled) onConfirm('swap'); }}>
          <ArrowLeftRight size={16} aria-hidden="true" /> {CONFLICT_TEXT.swap}
        </button>
      </div>
    </section>
  );
}

/** Fim da conferência (T-10.5): "Conferido." e o próximo, se houver. */
function DoneView({ remaining, position, total, onNext }) {
  return (
    <section className="conflict-done stack-sm" aria-live="polite">
      <p className="conflict-done-title"><CircleCheck size={20} aria-hidden="true" /> {CONFLICT_TEXT.done}</p>
      <div className="conflict-actions">
        {remaining > 0 && (
          <button type="button" className="btn btn-primary" onClick={onNext}>
            {CONFLICT_TEXT.next(position, total)}
          </button>
        )}
        <Link className="btn btn-secondary" to="/avisos">{CONFLICT_TEXT.back}</Link>
      </div>
    </section>
  );
}

/** Ações: conferir uma marcação (manter ou trocar) e avançar. Marcar conferido fecha o aviso (CA-17.3). */
function useConflictActions(state, conferredCount, setConferred) {
  const toast = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [finishedId, setFinishedId] = useState(null);

  const confirm = async (conflict, choice) => {
    setBusy(true);
    try {
      await api.post(`/conflicts/${conflict.id}/resolve`, { choice });
      setConferred(conferredCount + 1);
      setFinishedId(conflict.id);
      await state.reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
      state.reload({ silent: true });
    } finally {
      setBusy(false);
    }
  };

  const goNext = (items) => {
    setFinishedId(null);
    navigate(`/conflitos/${items[0].id}`);
  };

  return { busy, confirm, finishedId, setFinishedId, goNext };
}

export function ConflictsPage() {
  const { id } = useParams();
  const state = useApi('/conflicts?status=open');
  const [conferredCount, setConferred] = useState(0);
  const { busy, confirm, finishedId, goNext } = useConflictActions(state, conferredCount, setConferred);

  return (
    <>
      <PageHeader title={CONFLICT_TEXT.pageTitle} eyebrow="Avisos" back={{ to: '/avisos', label: 'Avisos' }} />
      <Async state={state} rows={2}>
        {(data) => {
          const items = data.items;
          if (finishedId !== null) {
            return (
              <DoneView remaining={items.length} position={conferredCount + 1}
                total={conferredCount + items.length} onNext={() => goNext(items)} />
            );
          }
          if (items.length === 0) {
            return <EmptyState title={conferredCount > 0 ? CONFLICT_TEXT.done : 'Nenhuma marcação para conferir.'}>
              <Link className="btn btn-secondary" to="/avisos">{CONFLICT_TEXT.back}</Link>
            </EmptyState>;
          }
          const current = items.find((c) => String(c.id) === id) ?? items[0];
          return current.kind === 'rejected'
            ? <RejectedView conflict={current} busy={busy} onConfirm={(choice) => confirm(current, choice)} />
            : <ComparisonView conflict={current} busy={busy} onConfirm={(choice) => confirm(current, choice)} />;
        }}
      </Async>
    </>
  );
}
