// Central de avisos do computador e do celular (RF-17, CA-17.2, CA-17.3). Lista "Para resolver" e
// "Outros avisos"; abrir um aviso marca como lido e leva à tela que resolve o assunto.
import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BellOff } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { useToast } from '../../components/Toast.jsx';
import { Async, ConfirmDialog, EmptyState, PageHeader } from '../../components/ui.jsx';
import { NotificationItem } from './NotificationItem.jsx';
import { NOTIFICATION_TEXT, unreadPhrase } from './notification-texts.js';
import { undoDismissAction } from './undo-dismiss.js';
import { caminhoInterno } from '../../lib/rota-interna.js';
import '../../styles/notifications.css';

// "Para resolver": avisos que pedem ação e faltas (a falta tem a remarcação como ação, CA-18.1).
const needsAttention = (notice) => notice.requires_action || notice.kind === 'absence';

function NoticeSection({ id, title, notices, handlers }) {
  if (notices.length === 0) return null;
  return (
    <section className="stack-sm" aria-labelledby={id}>
      <h2 id={id} className="notice-section-title">{title}</h2>
      <ul className="notice-list">
        {notices.map((notice) => (
          <NotificationItem key={notice.id} notice={notice} {...handlers} />
        ))}
      </ul>
    </section>
  );
}

function NoticeLists({ items, handlers }) {
  if (items.length === 0) return <EmptyState icon={BellOff} title={NOTIFICATION_TEXT.empty} />;
  return (
    <div className="stack">
      <NoticeSection id="avisos-para-resolver" title={NOTIFICATION_TEXT.sectionResolve}
        notices={items.filter(needsAttention)} handlers={handlers} />
      <NoticeSection id="avisos-outros" title={NOTIFICATION_TEXT.sectionOther}
        notices={items.filter((n) => !needsAttention(n))} handlers={handlers} />
    </div>
  );
}

/** Ações da central: ler, abrir o assunto e dispensar falta (com confirmação, T-11.10). */
function useNoticeActions(state) {
  const { reload } = state;
  const toast = useToast();
  const navigate = useNavigate();
  const [dismissing, setDismissing] = useState(null);
  const [busy, setBusy] = useState(false);

  const markRead = useCallback(async (notice) => {
    await api.post(`/notifications/${notice.id}/read`);
    reload({ silent: true });
  }, [reload]);

  const open = useCallback(async (notice) => {
    try {
      if (!notice.read_at) await markRead(notice);
      // M12: o destino vem do servidor; só aceita caminho interno (senão, vai para a página inicial).
      navigate(caminhoInterno(notice.target_route));
    } catch (err) {
      toast.error(err.message);
    }
  }, [markRead, navigate, toast]);

  const confirmDismiss = async () => {
    setBusy(true);
    try {
      const notice = dismissing;
      await api.post(`/notifications/${notice.id}/dismiss`);
      const action = undoDismissAction({ post: (url) => api.post(url), toast, onUndone: () => reload({ silent: true }) }, notice);
      toast.success(NOTIFICATION_TEXT.dismissed, { action });
      setDismissing(null);
      reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handlers = {
    onOpen: (notice) => open(notice),
    onRead: (notice) => markRead(notice).catch((err) => toast.error(err.message)),
    onDismiss: (notice) => setDismissing(notice),
  };
  return { handlers, dismissing, setDismissing, confirmDismiss, busy };
}

export function NotificationsPage() {
  const state = useApi('/notifications?status=open');
  const { handlers, dismissing, setDismissing, confirmDismiss, busy } = useNoticeActions(state);

  return (
    <>
      <PageHeader
        title={NOTIFICATION_TEXT.pageTitle}
        subtitle={state.data ? unreadPhrase(state.data.unread_count) : undefined}
      />
      <Async state={state} rows={3}>
        {(data) => <NoticeLists items={data.items} handlers={handlers} />}
      </Async>
      <ConfirmDialog
        open={Boolean(dismissing)}
        title={NOTIFICATION_TEXT.dismissTitle}
        message={NOTIFICATION_TEXT.dismissMessage}
        confirmLabel={NOTIFICATION_TEXT.dismissConfirm}
        cancelLabel={NOTIFICATION_TEXT.dismissCancel}
        busy={busy}
        onConfirm={confirmDismiss}
        onCancel={() => setDismissing(null)}
      />
    </>
  );
}
