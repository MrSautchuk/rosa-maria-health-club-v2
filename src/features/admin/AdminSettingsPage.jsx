// Administração > Configurações (decisão do Allan, 22/12/2026): cinco abas. Minha senha, Celulares e sessões,
// Backup, Alertas e logs e Sistema (só leitura). Cada aba usa o que já existe no servidor; o que é novo
// fica em GET/PUT /admin/settings, /admin/devices e /admin/sessions. A tela é só do superuser (AdminRoutes).
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { useToast } from '../../components/Toast.jsx';
import { ConfirmDialog, Field } from '../../components/ui.jsx';
import { TabBar, TabPanel } from '../../components/TabBar.jsx';
import { getErrorCode } from '../../../shared/domain/error-codes.js';
import { TypeToConfirmDialog } from '../../components/TypeToConfirmDialog.jsx';
import { mostrarAcoesDeDados } from '../../lib/recursos-de-producao.js';
import { ErrorNotice } from './AdminStatus.jsx';
import { serverFailure } from './admin-rules.js';
import { PasswordSettings } from '../settings/PasswordForm.jsx';
import { AdminPageHeader } from './AdminLayout.jsx';
import { runAdminBackup } from './admin-api.js';
import { formatShortDayTime, formatDateTime, roleLabel } from './admin-format.js';

const PREFIX = 'admin-config';
const TABS = [
  { id: 'senha', label: 'Minha senha' },
  { id: 'celulares', label: 'Celulares e sessões' },
  { id: 'backup', label: 'Backup' },
  { id: 'alertas', label: 'Alertas e logs' },
  { id: 'sistema', label: 'Sistema' },
];

export function AdminSettingsPage() {
  const [params, setParams] = useSearchParams();
  const asked = params.get('aba');
  const tab = TABS.some((t) => t.id === asked) ? asked : 'senha';
  const choose = (id) => setParams({ aba: id }, { replace: true });

  return (
    <>
      <AdminPageHeader title="Configurações" subtitle="Ajustes do sistema e da sua conta de administrador." />
      <TabBar idPrefix={PREFIX} label="Seções das configurações" tabs={TABS} value={tab} onChange={choose} />
      <TabPanel idPrefix={PREFIX} id="senha" hidden={tab !== 'senha'}><PasswordSettings /></TabPanel>
      <TabPanel idPrefix={PREFIX} id="celulares" hidden={tab !== 'celulares'}><DevicesAndSessions /></TabPanel>
      <TabPanel idPrefix={PREFIX} id="backup" hidden={tab !== 'backup'}><BackupTab /></TabPanel>
      <TabPanel idPrefix={PREFIX} id="alertas" hidden={tab !== 'alertas'}><AlertsTab /></TabPanel>
      <TabPanel idPrefix={PREFIX} id="sistema" hidden={tab !== 'sistema'}><SystemTab /></TabPanel>
    </>
  );
}

/** Falha ao carregar: mensagem clara e botão para tentar de novo (nunca fica em "Carregando…"). */
function LoadFailed({ what, onRetry }) {
  return (
    <div className="stack" role="alert">
      <p className="field-error">Não deu para carregar {what}.</p>
      <div className="form-actions">
        <button type="button" className="btn btn-secondary admin-action" onClick={onRetry}>Tentar de novo</button>
      </div>
    </div>
  );
}

function Loading() {
  return <p className="muted" role="status">Carregando…</p>;
}

/* Celulares e sessões: os celulares são os da Rosa; as sessões são de todas as contas (menos a que está em uso). */
function DevicesAndSessions() {
  const toast = useToast();
  const devices = useApi('/admin/devices');
  const sessions = useApi('/admin/sessions');
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    setBusy(true);
    try {
      if (pending.kind === 'celular') {
        await api.del(`/admin/devices/${encodeURIComponent(pending.id)}`);
        toast.success(`"${pending.name}" foi desconectado.`);
      } else {
        await api.del(`/admin/sessions/${pending.id}`);
        toast.success('Sessão encerrada.');
      }
      setPending(null);
      devices.reload({ silent: true });
      sessions.reload({ silent: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <section className="card" aria-labelledby="admin-celulares-titulo">
        <div className="card-head"><h2 id="admin-celulares-titulo">Celulares conectados</h2></div>
        <div className="card-body stack">
          {devices.error && <LoadFailed what="os celulares" onRetry={() => devices.reload()} />}
          {!devices.error && !devices.data && <Loading />}
          {devices.data && devices.data.items.length === 0 && <p className="muted">Nenhum celular conectado.</p>}
          <ul className="list">
            {(devices.data?.items ?? []).map((d) => (
              <li key={d.id} className="list-row">
                <span className="grow"><span className="strong">{d.name}</span>
                  <span className="muted"> · último sinal: {d.last_seen_at ? formatDateTime(d.last_seen_at) : 'nunca'}</span></span>
                <button type="button" className="btn btn-ghost admin-action" onClick={() => setPending({ kind: 'celular', id: d.id, name: d.name })}>
                  Desconectar
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="card" aria-labelledby="admin-sessoes-titulo">
        <div className="card-head"><h2 id="admin-sessoes-titulo">Sessões ativas</h2></div>
        <div className="card-body stack">
          <p className="muted">Entradas ativas no sistema, de todas as contas. Encerrar uma sessão desconecta essa entrada na hora. A sessão que você está usando não aparece para encerrar.</p>
          {sessions.error && <LoadFailed what="as sessões" onRetry={() => sessions.reload()} />}
          {!sessions.error && !sessions.data && <Loading />}
          <ul className="list">
            {(sessions.data?.items ?? []).map((s) => (
              <li key={s.id} className="list-row">
                <span className="grow">
                  <span className="strong">{s.user.name || s.user.username}</span>
                  <span className="muted"> · {roleLabel(s.user.role_code)} · entrou em {formatDateTime(s.created_at)} · último uso {formatDateTime(s.last_seen_at)}</span>
                </span>
                {s.current
                  ? <span className="tag">Esta sessão</span>
                  : <button type="button" className="btn btn-ghost admin-action" onClick={() => setPending({ kind: 'sessao', id: s.id, name: s.user.name || s.user.username })}>Encerrar</button>}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <ConfirmDialog
        open={!!pending}
        danger
        busy={busy}
        title={pending?.kind === 'celular' ? 'Desconectar este celular?' : 'Encerrar esta sessão?'}
        message={pending?.kind === 'celular'
          ? `O celular "${pending?.name}" deixa de sincronizar até ser conectado de novo.`
          : `A entrada de ${pending?.name} sai na hora. A pessoa precisa entrar de novo.`}
        confirmLabel={pending?.kind === 'celular' ? 'Desconectar' : 'Encerrar'}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
    </div>
  );
}

/* Backup: horário diário e botão. A situação e o botão são os mesmos da saúde do painel (GET /backup). */
function BackupTab() {
  const toast = useToast();
  const status = useApi('/backup');
  const settings = useApi('/admin/settings');
  const [running, setRunning] = useState(false);

  async function runNow() {
    setRunning(true);
    try {
      const outcome = await runAdminBackup();
      if (outcome.status === 'ok') {
        toast.success('Backup feito e guardado com segurança.');
      } else {
        const text = outcome.error_code ? getErrorCode(outcome.error_code).message : 'Motivo não informado.';
        toast.error(`Não deu certo. ${text} Cód. de erro ${outcome.error_code ?? '—'}.`);
      }
    } catch (err) {
      toast.error(err.status === 409 ? err.message : 'Não deu para fazer o backup agora.');
    } finally {
      setRunning(false);
      status.reload({ silent: true });
    }
  }

  if (status.error || settings.error) {
    return <LoadFailed what="o backup" onRetry={() => { status.reload(); settings.reload(); }} />;
  }
  if (!settings.data || !status.data) return <Loading />;
  const b = status.data;
  return (
    <div className="stack">
      <section className="card" aria-labelledby="admin-backup-situacao">
        <div className="card-head"><h2 id="admin-backup-situacao">Situação do backup</h2></div>
        <div className="card-body stack">
          {!b.destination_configured && <p className="muted">Falta configurar a hospedagem ou a chave de criptografia do backup.</p>}
          {b.destination_configured && b.last_run_at === null && <p className="muted">Ainda não rodou.</p>}
          {b.destination_configured && b.last_run_at !== null && (
            <p>{b.last_ok ? `Último backup deu certo em ${formatShortDayTime(b.last_ok_at)}.` : 'A última tentativa não deu certo.'}</p>
          )}
          {b.next_run_at && <p className="muted">Próximo backup: {formatShortDayTime(b.next_run_at)}.</p>}
          <div className="form-actions">
            <button type="button" className="btn btn-secondary admin-action" onClick={runNow} disabled={running || !b.destination_configured}>
              {running ? 'Fazendo backup…' : 'Fazer backup agora'}
            </button>
          </div>
        </div>
      </section>
      <BackupTimeForm
        key={settings.data.backup_time}
        initial={settings.data.backup_time}
        onSaved={() => { settings.reload({ silent: true }); status.reload({ silent: true }); }}
      />
    </div>
  );
}

function BackupTimeForm({ initial, onSaved }) {
  const toast = useToast();
  const [time, setTime] = useState(initial);
  const [error, setError] = useState('');
  async function save(event) {
    event.preventDefault();
    setError('');
    try {
      await api.put('/admin/settings', { backup_time: time });
      toast.success('Horário do backup salvo.');
      onSaved();
    } catch (err) {
      setError(err.fieldErrors?.backup_time ?? err.message);
    }
  }
  return (
    <form className="card" onSubmit={save} noValidate>
      <div className="card-head"><h2>Horário do backup diário</h2></div>
      <div className="card-body stack">
        <Field label="Horário" error={error} hint="O backup roda todo dia nesse horário. Se o computador estiver desligado, roda ao ligar.">
          {(a) => <input {...a} className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} />}
        </Field>
        <div className="form-actions"><button className="btn btn-primary admin-action">Salvar horário</button></div>
      </div>
    </form>
  );
}

/* Alertas e logs: limite do alerta de disco e prazo de guarda da trilha e dos erros. */
function AlertsTab() {
  const settings = useApi('/admin/settings');
  if (settings.error) return <LoadFailed what="as configurações" onRetry={() => settings.reload()} />;
  if (!settings.data) return <Loading />;
  const { disk_alert_gb, audit_retention_days, error_retention_days } = settings.data;
  return (
    <AlertsForm
      key={`${disk_alert_gb}-${audit_retention_days}-${error_retention_days}`}
      initial={{ disk_alert_gb, audit_retention_days, error_retention_days }}
      onSaved={() => settings.reload({ silent: true })}
    />
  );
}

function AlertsForm({ initial, onSaved }) {
  const toast = useToast();
  const [v, setV] = useState({
    disk_alert_gb: String(initial.disk_alert_gb),
    audit_retention_days: String(initial.audit_retention_days),
    error_retention_days: String(initial.error_retention_days),
  });
  const [errors, setErrors] = useState({});
  const set = (key) => (e) => setV((s) => ({ ...s, [key]: e.target.value }));

  async function save(event) {
    event.preventDefault();
    try {
      await api.put('/admin/settings', {
        disk_alert_gb: Number(v.disk_alert_gb),
        audit_retention_days: Number(v.audit_retention_days),
        error_retention_days: Number(v.error_retention_days),
      });
      setErrors({});
      toast.success('Configurações de alertas e registros salvas.');
      onSaved();
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      toast.error(err.message);
    }
  }

  return (
    <form className="card" onSubmit={save} noValidate>
      <div className="card-head"><h2>Alertas e registros</h2></div>
      <div className="card-body stack">
        <div className="form-grid">
          <Field label="Avisar quando o disco tiver menos de (GB)" error={errors.disk_alert_gb} hint="Padrão: 1 GB.">
            {(a) => <input {...a} className="input num" type="number" min={1} max={100} step={1} value={v.disk_alert_gb} onChange={set('disk_alert_gb')} />}
          </Field>
          <Field label="Guardar a trilha de ações por (dias)" error={errors.audit_retention_days} hint="Padrão: 90 dias. Registros mais antigos são apagados. Mínimo 30.">
            {(a) => <input {...a} className="input num" type="number" min={30} max={3650} step={1} value={v.audit_retention_days} onChange={set('audit_retention_days')} />}
          </Field>
          <Field label="Guardar os registros de erro por (dias)" error={errors.error_retention_days} hint="Padrão: 90 dias. Mínimo 30.">
            {(a) => <input {...a} className="input num" type="number" min={30} max={3650} step={1} value={v.error_retention_days} onChange={set('error_retention_days')} />}
          </Field>
        </div>
        <div className="form-actions"><button className="btn btn-primary admin-action">Salvar alertas e registros</button></div>
      </div>
    </form>
  );
}

/* Sistema: só leitura. */
function SystemTab() {
  const system = useApi('/system/status');
  if (system.error) return <LoadFailed what="os dados do sistema" onRetry={() => system.reload()} />;
  if (!system.data) return <Loading />;
  return (
    <div className="stack">
      <section className="card" aria-labelledby="admin-sistema-titulo">
        <div className="card-head"><h2 id="admin-sistema-titulo">Sistema</h2></div>
        <div className="card-body">
          <dl className="admin-dl">
            <dt>Versão</dt><dd>{system.data.version}</dd>
            <dt>Versão do banco</dt><dd>{system.data.schema_version}</dd>
            <dt>Endereço neste computador</dt><dd>{window.location.origin}</dd>
          </dl>
        </div>
      </section>
      {mostrarAcoesDeDados(import.meta.env.PROD) && <DataActions />}
    </div>
  );
}

/* Dados (decisão do Allan, 23/12/2026): apagar tudo e restaurar a demonstração só para o superuser.
   Os dois apagam dados reais; a pessoa digita a frase para liberar o botão. */
const DATA_ACTIONS = {
  clear: {
    path: '/demo/clear',
    title: 'Apagar tudo e começar do zero?',
    consequence: 'Somem todos os alunos, exercícios, treinos, agenda, frequência, avaliações e fotos da Rosa. Esta ação não tem como ser desfeita. As cópias de segurança já feitas não mudam.',
    expected: 'apagar tudo',
    confirmLabel: 'Apagar tudo',
    busyLabel: 'Apagando…',
    done: 'Dados apagados. Sistema pronto para uso real.',
  },
  reset: {
    path: '/demo/reset',
    title: 'Restaurar a demonstração?',
    consequence: 'Os dados atuais são substituídos pelos dados fictícios de demonstração. Os dados reais somem. Esta ação não tem como ser desfeita.',
    expected: 'restaurar demonstração',
    confirmLabel: 'Restaurar demonstração',
    busyLabel: 'Restaurando…',
    done: 'Demonstração restaurada.',
  },
};

function DataActions() {
  const toast = useToast();
  const [action, setAction] = useState(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);
  const current = action ? DATA_ACTIONS[action] : null;

  function close() {
    setAction(null);
    setFailure(null);
  }

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      await api.post(current.path);
      toast.success(current.done);
      setAction(null);
      setTimeout(() => window.location.assign('/'), 400);
    } catch (err) {
      setFailure(serverFailure(err, 'Não deu para fazer agora. Tente de novo.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card" aria-labelledby="admin-dados-titulo">
      <div className="card-head"><h2 id="admin-dados-titulo">Dados</h2></div>
      <div className="card-body stack">
        <p className="strong">Cuidado: estas ações apagam dados reais e não têm como ser desfeitas.</p>
        <div className="row-between">
          <p className="muted grow">Restaurar a demonstração apaga os dados atuais e carrega alunos, treinos e avaliações fictícios.</p>
          <button type="button" className="btn btn-danger admin-action" onClick={() => setAction('reset')}>Restaurar demonstração</button>
        </div>
        <div className="row-between">
          <p className="muted grow">Apagar tudo e começar do zero remove todos os alunos, treinos, avaliações e fotos, para cadastrar os alunos reais.</p>
          <button type="button" className="btn btn-danger admin-action" onClick={() => setAction('clear')}>Apagar tudo e começar do zero</button>
        </div>
      </div>
      {current && (
        <TypeToConfirmDialog
          key={action}
          title={current.title}
          consequence={current.consequence}
          expected={current.expected}
          fieldLabel="Para confirmar, digite a frase abaixo"
          confirmLabel={current.confirmLabel}
          busyLabel={current.busyLabel}
          busy={busy}
          error={failure && <ErrorNotice failure={failure} />}
          onConfirm={confirm}
          onCancel={close}
        />
      )}
    </section>
  );
}
