import { useParams, Link } from 'react-router-dom';
import { LayoutGrid } from 'lucide-react';
import { SlotBrowser } from './SlotBrowser.jsx';
import { AppointmentDetail } from './AppointmentDetail.jsx';
import { StatusBanners } from '../shell/DesktopShell.jsx';
import PendingSyncBadge from '../../components/PendingSyncBadge.jsx';

/**
 * Experiência de consulta durante o atendimento (pensada para o celular PWA).
 * No computador é exibida em uma coluna estreita, para testes e consulta.
 */
export function Atendimento({ framed }) {
  const { id } = useParams();
  return (
    <div className={`m-app ${framed ? 'framed' : ''}`}>
      {framed && (
        <Link to="/" className="btn btn-secondary btn-sm" style={{ position: 'fixed', top: 16, left: 16, zIndex: 20 }}>
          <LayoutGrid aria-hidden="true" />Voltar ao painel
        </Link>
      )}
      <StatusBanners compact />
      <PendingSyncBadge />
      {id ? <AppointmentDetail id={id} /> : <SlotBrowser />}
    </div>
  );
}
