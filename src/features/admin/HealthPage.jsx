// Saúde do sistema (W21): versão, disco, banco, backup e sincronização. Entrada padrão do painel.
// Backup e sincronização ainda não existem no servidor: "Ainda não ligado" é neutro, nunca alarme.
import { useCallback, useEffect, useId, useState } from 'react';
import { AlertTriangle, Database, HardDrive, Info, RotateCw, Smartphone, Save } from 'lucide-react';
import { useToast } from '../../components/Toast.jsx';
import { AdminPageHeader } from './AdminLayout.jsx';
import { AdminAsync, LoadError, NotYetValue } from './AdminStatus.jsx';
import { getAdminHealth } from './admin-api.js';
import {
  formatDayTimeAt, formatGigabytes, formatMegabytes, formatShortDayTime, formatUpdatedAt,
} from './admin-format.js';

function HealthCard({ icon: Icon, title, children }) {
  const titleId = useId();
  return (
    <section className="admin-health-card" aria-labelledby={titleId}>
      <h2 id={titleId}><Icon aria-hidden="true" />{title}</h2>
      {children}
    </section>
  );
}

function BackupValue({ lastBackup, backupStatus }) {
  if (!lastBackup) {
    return (
      <>
        <p className="admin-health-value"><NotYetValue text="Ainda não ligado." /></p>
        <p className="admin-health-note">Status: {backupStatus}.</p>
        <p className="admin-health-note">Aparece aqui quando o backup automático estiver funcionando.</p>
      </>
    );
  }
  return <p className="admin-health-value">Deu certo em {formatShortDayTime(lastBackup)}.</p>;
}

function SyncValue({ lastSync }) {
  if (!lastSync) {
    return (
      <>
        <p className="admin-health-value"><NotYetValue text="Ainda não ligada." /></p>
        <p className="admin-health-note">Aparece aqui quando o sistema começar a sincronizar com o celular.</p>
      </>
    );
  }
  return <p className="admin-health-value">{formatDayTimeAt(lastSync)}</p>;
}

/** Alertas do servidor (DISK-301 abaixo de 1 GB). Texto e código; o ícone repete o sinal sem depender da cor. */
function HealthAlerts({ alerts }) {
  if (!alerts?.length) return null;
  return (
    <div className="stack-sm">
      {alerts.map((alert) => (
        <div key={alert.code} className="notice notice-warning" role="status">
          <AlertTriangle aria-hidden="true" />
          <div className="grow stack-sm">
            <span className="admin-health-value">{alert.title}</span>
            <span>{alert.body}</span>
            <span className="num">Cód. de erro {alert.code}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function HealthGrid({ health }) {
  return (
    <>
      <HealthAlerts alerts={health.alerts} />
      <div className="admin-health-grid">
        <HealthCard icon={Info} title="Versão instalada">
          <p className="admin-health-value num">{health.version}</p>
        </HealthCard>
        <HealthCard icon={HardDrive} title="Espaço livre no disco">
          <p className="admin-health-value num">{formatGigabytes(health.disk_free_bytes)} GB livres</p>
          <p className="admin-health-note num">
            de {formatGigabytes(health.disk_total_bytes)} GB no total ({health.disk_free_percent}% livre)
          </p>
        </HealthCard>
        <HealthCard icon={Database} title="Banco de dados">
          <p className="admin-health-value num">{formatMegabytes(health.db_size_bytes)} MB</p>
        </HealthCard>
        <HealthCard icon={Save} title="Último backup">
          <BackupValue lastBackup={health.last_backup} backupStatus={health.backup_status} />
        </HealthCard>
        <HealthCard icon={Smartphone} title="Última sincronização com o celular">
          <SyncValue lastSync={health.last_sync} />
        </HealthCard>
      </div>
    </>
  );
}

/** Carrega a saúde do sistema. Não atualiza sozinho (sem tráfego extra no 4G); só pelo botão. */
function useHealth() {
  const toast = useToast();
  const [state, setState] = useState({ data: null, error: null, loading: true, updatedAt: null });

  const load = useCallback(async (announce) => {
    setState((s) => ({ ...s, loading: true }));
    try {
      const data = await getAdminHealth();
      const updatedAt = new Date();
      setState({ data, error: null, loading: false, updatedAt });
      if (announce) toast.success(formatUpdatedAt(updatedAt));
    } catch (error) {
      setState((s) => ({ ...s, error, loading: false }));
    }
  }, [toast]);

  useEffect(() => { load(false); }, [load]);
  return { ...state, reload: () => load(true) };
}

export function HealthPage() {
  const health = useHealth();
  const refresh = () => { if (!health.loading) health.reload(); };
  const refreshButton = (
    <button type="button" className="btn btn-primary admin-action" aria-disabled={health.loading} onClick={refresh}>
      <RotateCw aria-hidden="true" />{health.loading ? 'Atualizando…' : 'Atualizar'}
    </button>
  );
  return (
    <>
      <AdminPageHeader
        title="Saúde do sistema"
        subtitle="Como está o sistema agora."
        actions={refreshButton}
      />
      {health.updatedAt && <p className="admin-updated">{formatUpdatedAt(health.updatedAt)}</p>}
      <AdminAsync state={health} rows={5}>
        {(data) => <HealthGrid health={data} />}
      </AdminAsync>
      {health.error && health.data && <LoadError error={health.error} onRetry={health.reload} />}
    </>
  );
}
