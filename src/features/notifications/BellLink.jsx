// Sino da barra lateral: leva à central de avisos e mostra quantos avisos não foram lidos (CA-17.2).
// A contagem vem de GET /notifications e é atualizada a cada troca de tela.
import { useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { NOTIFICATION_TEXT } from './notification-texts.js';

export function BellLink() {
  const { pathname } = useLocation();
  const state = useApi('/notifications');
  const { reload } = state;

  useEffect(() => { reload({ silent: true }); }, [pathname, reload]);

  const unread = state.data?.unread_count ?? 0;
  return (
    <NavLink to="/avisos" title={NOTIFICATION_TEXT.pageTitle} aria-label={NOTIFICATION_TEXT.bellLabel(unread)} className="bell-link">
      <Bell aria-hidden="true" />
      <span>{NOTIFICATION_TEXT.pageTitle}</span>
      {unread > 0 && <span className="bell-count" aria-hidden="true">{unread}</span>}
    </NavLink>
  );
}
