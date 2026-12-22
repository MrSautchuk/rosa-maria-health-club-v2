// Uma linha da central de avisos: ícone, título, data e os botões de ação (CA-17.2, CA-17.3).
// Não lido = filete dourado e negrito; "Novo" só para o leitor de tela (T-07.10).
import { formatDateTimeBR } from '../../../shared/domain/time.js';
import { KIND_META, NOTIFICATION_TEXT } from './notification-texts.js';

export function NotificationItem({ notice, onOpen, onRead, onDismiss }) {
  const meta = KIND_META[notice.kind] ?? KIND_META.update;
  const Icon = meta.icon;
  const unread = !notice.read_at;
  return (
    <li className={`notice-item ${unread ? 'is-unread' : ''}`}>
      <div className="notice-item-main">
        <span className="notice-item-icon" aria-hidden="true"><Icon /></span>
        <div className="grow stack-sm">
          <p className="notice-item-title">
            {unread && <span className="sr-only">{NOTIFICATION_TEXT.newForReader}: </span>}
            {notice.title}
          </p>
          {notice.body && <p className="notice-item-body">{notice.body}</p>}
          <p className="notice-item-meta">
            {notice.error_code && <span>Cód. de erro {notice.error_code} · </span>}
            <time dateTime={notice.created_at}>{formatDateTimeBR(notice.created_at)}</time>
          </p>
        </div>
      </div>
      <div className="notice-item-actions">
        <button type="button" className="btn btn-primary btn-sm" onClick={() => onOpen(notice)}>{meta.action}</button>
        {unread && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => onRead(notice)}>
            {NOTIFICATION_TEXT.markRead}
          </button>
        )}
        {notice.kind === 'absence' && !notice.requires_action && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onDismiss(notice)}>
            {NOTIFICATION_TEXT.dismissLink}
          </button>
        )}
      </div>
    </li>
  );
}
