import { useParams, Link } from 'react-router-dom';
import { LayoutGrid } from 'lucide-react';
import { SlotBrowser } from './SlotBrowser.jsx';
import { AppointmentDetail } from './AppointmentDetail.jsx';
import { AssessmentMobile } from './AssessmentMobile.jsx';
import { StatusBanners } from '../shell/DesktopShell.jsx';
import PendingSyncBadge from '../../components/PendingSyncBadge.jsx';
import SyncNetNotice from '../../components/SyncNetNotice.jsx';
import SyncStorageNotice from '../../components/SyncStorageNotice.jsx';

/**
 * Experiência de consulta durante o atendimento (pensada para o celular PWA).
 * No computador é exibida em uma coluna estreita, para testes e consulta.
 * assessment: tela de lançar avaliação física do atendimento (/atendimento/:id/avaliacao).
 */
export function Atendimento({ framed, assessment = false }) {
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
      <SyncNetNotice />
      <SyncStorageNotice />
      {assessment ? <AssessmentMobile id={id} /> : id ? <AppointmentDetail id={id} /> : <SlotBrowser />}
    </div>
  );
}
