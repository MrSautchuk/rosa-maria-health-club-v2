// Saúde do sistema (W21): versão, disco, banco, backup e sincronização. Entrada padrão do painel.
// Backup: situação real do servidor (GET /admin/health, campo backup) e botão "Fazer backup agora" (POST /backup/run).
// A tela é só do superuser (AdminRoutes). Sincronização com o celular ainda não existe: "Ainda não ligada" é neutro.
import { useCallback, useEffect, useId, useState } from 'react';
import { AlertTriangle, Database, HardDrive, Info, RotateCw, Smartphone, Save } from 'lucide-react';
import { useToast } from '../../components/Toast.jsx';
import { getErrorCode } from '../../../shared/domain/error-codes.js';
import { AdminPageHeader } from './AdminLayout.jsx';
import { AdminAsync, LoadError, NotYetValue } from './AdminStatus.jsx';
import { getAdminHealth, runAdminBackup } from './admin-api.js';
import { failureMessage } from './admin-rules.js';
import {
  formatDayTimeAt, formatGigabytes, formatMegabytes, formatShortDayTime, formatUpdatedAt,
} from './admin-format.js';

/** Card da grade de saúde. `wide` ocupa as duas colunas no computador (ex.: Versão instalada). */
function HealthCard({ icon: Icon, title, wide = false, children }) {
  const titleId = useId();
  const className = wide ? 'admin-health-card admin-health-card-wide' : 'admin-health-card';
  return (
    <section className={className} aria-labelledby={titleId}>
      <h2 id={titleId}><Icon aria-hidden="true" />{title}</h2>
      {children}
    </section>
  );
}

/** Aviso de alerta do servidor (disco ou backup): texto e código; o ícone repete o sinal sem depender da cor. */
function HealthNotice({ title, body, code }) {
  return (
    <div className="notice notice-warning" role="status">
      <AlertTriangle aria-hidden="true" />
      <div className="grow stack-sm">
        {title && <span className="admin-health-value">{title}</span>}
        <span>{body}</span>
        <span className="num">Cód. de erro {code}</span>
      </div>
    </div>
  );
}

function BackupValue({ backup }) {
  if (!backup.destination_configured) {
    return (
      <>
        <p className="admin-health-value"><NotYetValue text="Ainda não configurado." /></p>
        <p className="admin-health-note">Falta configurar a hospedagem ou a chave de criptografia do backup.</p>
      </>
    );
  }
  if (backup.last_run_at === null) {
    return (
      <>
        <p className="admin-health-value"><NotYetValue text="Ainda não rodou." /></p>
        <p className="admin-health-note">Próximo backup: {formatShortDayTime(backup.next_run_at)}.</p>
      </>
    );
  }
  return (
    <>
      <p className="admin-health-value">
        {backup.last_ok ? `Deu certo em ${formatShortDayTime(backup.last_ok_at)}.` : 'A última tentativa não deu certo.'}
      </p>
      {backup.last_ok && backup.last_size_bytes !== null && (
        <p className="admin-health-note num">Tamanho: {formatMegabytes(backup.last_size_bytes)} MB.</p>
      )}
      <p className="admin-health-note">Próximo backup: {formatShortDayTime(backup.next_run_at)}.</p>
      {backup.alert && <HealthNotice body={backup.alert.message} code={backup.alert.error_code} />}
    </>
  );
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

/** Alertas do servidor (DISK-301 abaixo de 1 GB). */
function HealthAlerts({ alerts }) {
  if (!alerts?.length) return null;
  return (
    <div className="stack-sm">
      {alerts.map((alert) => (
        <HealthNotice key={alert.code} title={alert.title} body={alert.body} code={alert.code} />
      ))}
    </div>
  );
}

/** Botão "Fazer backup agora" e o resultado (texto simples, lido por leitor de tela). */
function BackupRunControl({ run }) {
  return (
    <div className="stack-sm">
      <div>
        <button type="button" className="btn btn-secondary admin-action" aria-disabled={run.busy} onClick={run.start}>
          {run.busy ? 'Fazendo backup…' : 'Fazer backup agora'}
        </button>
      </div>
      <p className="admin-health-note" role="status" aria-live="polite">{run.result}</p>
    </div>
  );
}

function HealthGrid({ health, backupRun }) {
  return (
    <>
      <HealthAlerts alerts={health.alerts} />
      <div className="admin-health-grid">
        <HealthCard icon={Database} title="Banco de dados">
          <p className="admin-health-value num">{formatMegabytes(health.db_size_bytes)} MB</p>
        </HealthCard>
        <HealthCard icon={HardDrive} title="Espaço livre no disco">
          <p className="admin-health-value num">{formatGigabytes(health.disk_free_bytes)} GB livres</p>
          <p className="admin-health-note num">
            de {formatGigabytes(health.disk_total_bytes)} GB no total ({health.disk_free_percent}% livre)
          </p>
        </HealthCard>
        <HealthCard icon={Save} title="Backup">
          <BackupValue backup={health.backup} />
          <BackupRunControl run={backupRun} />
        </HealthCard>
        <HealthCard icon={Smartphone} title="Última sincronização com o celular">
          <SyncValue lastSync={health.last_sync} />
        </HealthCard>
        <HealthCard icon={Info} title="Versão instalada" wide>
          <p className="admin-health-value num">{health.version}</p>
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
  return { ...state, reload: () => load(true), refresh: () => load(false) };
}

/** Roda o backup agora e mostra o resultado; o código BKP-* vira a mensagem da lista oficial. */
function useBackupRun(refresh) {
  const [state, setState] = useState({ busy: false, result: '' });

  const start = async () => {
    if (state.busy) return;
    setState({ busy: true, result: '' });
    try {
      const outcome = await runAdminBackup();
      if (outcome.status === 'ok') {
        setState({ busy: false, result: 'Backup feito e guardado com segurança.' });
      } else {
        const text = outcome.error_code ? getErrorCode(outcome.error_code).message : 'Motivo não informado.';
        setState({ busy: false, result: `Não deu certo. ${text} Cód. de erro ${outcome.error_code ?? '—'}.` });
      }
    } catch (error) {
      const text = error?.status === 409 ? error.message : failureMessage(error, 'Não deu para fazer o backup agora.').message;
      setState({ busy: false, result: text });
    }
    refresh();
  };

  return { ...state, start };
}

export function HealthPage() {
  const health = useHealth();
  const backupRun = useBackupRun(health.refresh);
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
        {(data) => <HealthGrid health={data} backupRun={backupRun} />}
      </AdminAsync>
      {health.error && health.data && <LoadError error={health.error} onRetry={health.reload} />}
    </>
  );
}
