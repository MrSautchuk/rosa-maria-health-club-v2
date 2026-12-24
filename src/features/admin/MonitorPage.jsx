// Monitoramento do painel (robô sentinela, /admin/monitoramento). Semáforo por item com ícone e texto, sem barra colorida.
// Atualiza sozinho a cada 30 s só com a página visível. Avisos no celular pela Notification API, com a página
// aberta: a permissão é pedida só pelo botão "Ativar avisos", e só avisa quando um item piora.
// Erros: o superuser pode ignorar um código (continua no log de Erros; não conta e não avisa). Graves não têm botão.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { BellRing, CircleAlert, CircleCheck, EyeOff, OctagonAlert, RotateCcw, RotateCw, Smartphone } from 'lucide-react';
import { AdminPageHeader } from './AdminLayout.jsx';
import { AdminAsync } from './AdminStatus.jsx';
import { AdminDialog } from './AdminDialog.jsx';
import {
  getAdminMonitor, getAdminMonitorDevices, ignoreAdminMonitorError, restoreAdminMonitorError,
} from './admin-api.js';
import { formatDayTimeAt, formatUpdatedAt } from './admin-format.js';
import { worsenedItems } from '../../../shared/domain/monitor-status.js';

export const REFRESH_MS = 30_000;

const STATUS_WORD = { verde: 'Tudo certo', amarelo: 'Atenção', vermelho: 'Urgente' };
const STATUS_ICON = { verde: CircleCheck, amarelo: CircleAlert, vermelho: OctagonAlert };

/** Texto do aviso no celular: "Disco: Atenção" e o que fazer. Lido pelo sistema operacional, sem termo técnico. */
export function alertText(item) {
  return {
    title: `${item.title}: ${STATUS_WORD[item.status]}`,
    body: item.action ? `${item.summary} ${item.action}` : item.summary,
  };
}

const occurrences = (n) => `${n} ${n === 1 ? 'ocorrência' : 'ocorrências'}`;

/** Só lê a página quando ela está visível (aba ativa ou app em primeiro plano). */
function usePageVisible() {
  const [visible, setVisible] = useState(() => document.visibilityState !== 'hidden');
  useEffect(() => {
    const onChange = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, []);
  return visible;
}

/** Leitura do monitoramento. Respostas antigas não sobrescrevem as novas. */
function useMonitor() {
  const [state, setState] = useState({ data: null, error: null, loading: true, updatedAt: null });
  const seq = useRef(0);
  const load = useCallback(async () => {
    const id = ++seq.current;
    setState((s) => ({ ...s, loading: true }));
    try {
      const data = await getAdminMonitor();
      if (id === seq.current) setState({ data, error: null, loading: false, updatedAt: new Date() });
    } catch (error) {
      if (id === seq.current) setState((s) => ({ ...s, error, loading: false }));
    }
  }, []);
  return { ...state, load };
}

const canNotify = () => typeof window !== 'undefined' && 'Notification' in window;

/** Mostra o aviso: pelo registro do app (celular) quando existe; senão pela API direta do navegador. */
async function showAlert(item) {
  const { title, body } = alertText(item);
  const options = { body, tag: `monitor-${item.id}`, lang: 'pt-BR' };
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) return await registration.showNotification(title, options);
    return new Notification(title, options);
  } catch {
    // O navegador não mostrou o aviso; a tela continua com o estado certo.
    return null;
  }
}

function AlertsControl({ permission, onActivate }) {
  if (permission === 'unsupported') {
    return <p className="admin-health-note">Este navegador não mostra avisos no celular.</p>;
  }
  if (permission === 'granted') {
    return <p className="admin-health-note"><BellRing aria-hidden="true" /> Avisos ativados para esta tela.</p>;
  }
  if (permission === 'denied') {
    return <p className="admin-health-note">Avisos bloqueados no navegador. Libere nas configurações do navegador para receber.</p>;
  }
  return (
    <div className="stack-sm">
      <button type="button" className="btn btn-secondary admin-action" onClick={onActivate}>
        <BellRing aria-hidden="true" />Ativar avisos
      </button>
      <p className="admin-health-note">Avisa aqui quando algo piorar, enquanto esta tela estiver aberta.</p>
    </div>
  );
}

function OverallBanner({ overall }) {
  const Icon = STATUS_ICON[overall.status];
  return (
    <section className={`monitor-overall monitor-${overall.status}`} aria-label="Situação geral" aria-live="polite">
      <p className="monitor-status"><Icon aria-hidden="true" />{STATUS_WORD[overall.status]}</p>
      <p className="monitor-title">{overall.title}</p>
      <p className="admin-health-note">{overall.summary}</p>
    </section>
  );
}

/** Um código de erro das últimas 24 h: contagem, e o botão de ignorar ou de voltar a avisar. Grave não tem botão. */
function CodeRow({ entry, busy, actions }) {
  return (
    <li className="monitor-code-row">
      <span className="monitor-code">{entry.code}</span>
      <span className="monitor-code-count">{occurrences(entry.total)}</span>
      {entry.severe && (
        <span className="monitor-code-note"><OctagonAlert aria-hidden="true" />Grave: não pode ser ignorado</span>
      )}
      {entry.ignored && <span className="monitor-code-note"><EyeOff aria-hidden="true" />Ignorado</span>}
      {entry.ignored && (
        <button type="button" className="btn btn-secondary monitor-code-action" data-action-code={entry.code}
          aria-disabled={busy} aria-label={`Voltar a avisar deste tipo de erro: ${entry.code}`}
          onClick={() => !busy && actions.onRestore(entry.code)}>
          <RotateCcw aria-hidden="true" />Voltar a avisar
        </button>
      )}
      {entry.can_ignore && !entry.ignored && (
        <button type="button" className="btn btn-secondary monitor-code-action" data-action-code={entry.code}
          aria-disabled={busy} aria-label={`Ignorar este tipo de erro: ${entry.code}`}
          onClick={() => !busy && actions.onIgnore(entry.code)}>
          <EyeOff aria-hidden="true" />Ignorar este tipo de erro
        </button>
      )}
    </li>
  );
}

/**
 * Linhas extras de cada card (T-32). Servidor: data da atualização. Backup: último e próximo.
 * Celulares: só as três linhas de conexões. Erros: a lista de códigos. Sincronização: o botão Ver aparelhos.
 */
function ItemDetails({ item, actions, busyCode }) {
  if (item.id === 'servidor') {
    return (
      <p className="monitor-detail">
        Última atualização do sistema: {item.updated_at ? formatDayTimeAt(item.updated_at) : '—'}
        {item.updated_from === 'inicio' && ' (hora em que o servidor iniciou; não é uma publicação)'}
      </p>
    );
  }
  if (item.id === 'backup') {
    return (
      <>
        <p className="monitor-detail">Último backup: {item.last_ok_at ? formatDayTimeAt(item.last_ok_at) : 'nenhum ainda'}</p>
        <p className="monitor-detail">Próximo backup: {item.next_run_at ? formatDayTimeAt(item.next_run_at) : 'não configurado'}</p>
      </>
    );
  }
  if (item.id === 'celulares') {
    return <>{item.lines.map((line) => <p className="monitor-detail" key={line}>{line}</p>)}</>;
  }
  if (item.id === 'erros') {
    return (
      <>
        {item.codes.length > 0 && (
          <ul className="monitor-codes" aria-label="Erros das últimas 24 horas, por código">
            {item.codes.map((entry) => (
              <CodeRow key={entry.code} entry={entry} busy={busyCode === entry.code} actions={actions} />
            ))}
          </ul>
        )}
        {item.ignored_total > 0 && item.status !== 'verde' && (
          <p className="monitor-detail">Ignorados nas últimas 24 horas: {occurrences(item.ignored_total)}. Continuam no log de Erros.</p>
        )}
      </>
    );
  }
  if (item.id === 'sincronizacao') {
    return (
      <button type="button" className="btn btn-secondary monitor-action-button" onClick={actions.onDevices}>
        <Smartphone aria-hidden="true" />Ver aparelhos
      </button>
    );
  }
  return null;
}

function ItemCard({ item, actions, busyCode }) {
  const titleId = useId();
  const Icon = STATUS_ICON[item.status];
  // Celulares mostram só as três linhas de conexões (T-32). Fora do verde, o motivo entra em uma linha abaixo delas.
  const isDevices = item.id === 'celulares';
  const showReason = isDevices && item.status !== 'verde';
  return (
    <article className={`monitor-card monitor-${item.status}`} aria-labelledby={titleId}>
      <h2 id={titleId} className="monitor-card-title">{item.title}</h2>
      <p className="monitor-status"><Icon aria-hidden="true" />{STATUS_WORD[item.status]}</p>
      {!isDevices && <p className="admin-health-note">{item.summary}</p>}
      <ItemDetails item={item} actions={actions} busyCode={busyCode} />
      {showReason && <p className="admin-health-note monitor-reason">{item.summary}</p>}
      {item.action && <p className="monitor-action"><strong>O que fazer:</strong> {item.action}</p>}
    </article>
  );
}

/** Aparelhos (Sincronização): do que está há mais tempo sem enviar para o que está há menos. Diálogo com foco. */
function DevicesDialog({ state, onClose }) {
  return (
    <AdminDialog title="Aparelhos e envio de dados" onClose={onClose}>
      {state.loading && <p className="admin-health-note">Carregando…</p>}
      {state.error && <p className="admin-health-note">{state.error.message}</p>}
      {state.items && state.items.length === 0 && <p>Nenhum celular registrado.</p>}
      {state.items && state.items.length > 0 && (
        <ul className="monitor-device-list" aria-label="Aparelhos, do que está há mais tempo sem enviar dados">
          {state.items.map((device) => (
            <li key={device.id} className="monitor-device-row">
              <strong>{device.name}</strong>
              <span className="monitor-device-owner">
                {device.professional ? `${device.professional.name}, ${device.professional.role}` : 'sem vínculo'}
              </span>
              <span>{device.last_sync_at ? `Sem enviar dados ${device.silence_text}.` : 'Nunca enviou dados.'}</span>
            </li>
          ))}
        </ul>
      )}
    </AdminDialog>
  );
}

function MonitorBody({ data, actions, busyCode }) {
  return (
    <>
      <OverallBanner overall={data.overall} />
      <div className="monitor-grid">
        {data.items.map((item) => <ItemCard key={item.id} item={item} actions={actions} busyCode={busyCode} />)}
      </div>
    </>
  );
}

export function MonitorPage() {
  const monitor = useMonitor();
  const visible = usePageVisible();
  const [permission, setPermission] = useState(() => (canNotify() ? Notification.permission : 'unsupported'));
  const [note, setNote] = useState('');
  const [busyCode, setBusyCode] = useState(null);
  const [devices, setDevices] = useState(null);
  const previous = useRef(null);
  const focusCode = useRef(null);
  const { data, load } = monitor;

  // Atualização a cada 30 s só enquanto a página está visível; ao voltar para ela, atualiza na hora.
  useEffect(() => {
    if (!visible) return undefined;
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [visible, load]);

  // Avisa só o item que piorou desde a leitura anterior (primeira leitura não avisa).
  useEffect(() => {
    if (!data) return;
    const worse = worsenedItems(previous.current, data.items);
    previous.current = Object.fromEntries(data.items.map((item) => [item.id, item.status]));
    if (canNotify() && Notification.permission === 'granted') worse.forEach((item) => showAlert(item));
  }, [data]);

  // Depois de ignorar ou voltar a avisar, o botão trocado some: o foco vai para o botão que ficou no lugar.
  useEffect(() => {
    if (!data || !focusCode.current) return;
    const button = document.querySelector(`[data-action-code="${focusCode.current}"]`);
    focusCode.current = null;
    button?.focus();
  }, [data]);

  const activate = async () => {
    if (!canNotify()) return;
    const answer = await Notification.requestPermission();
    setPermission(answer);
    setNote(answer === 'granted' ? 'Avisos ativados.' : '');
  };

  const changeCode = async (code, ignore) => {
    setBusyCode(code);
    focusCode.current = code;
    try {
      if (ignore) await ignoreAdminMonitorError(code);
      else await restoreAdminMonitorError(code);
      setNote(ignore
        ? `Erro ${code} ignorado. Ele continua no log de Erros, mas não conta no semáforo nem dispara aviso.`
        : `Erro ${code} volta a avisar.`);
      await load();
    } catch (error) {
      focusCode.current = null;
      setNote(error.message);
    } finally {
      setBusyCode(null);
    }
  };

  const openDevices = async () => {
    setDevices({ items: null, error: null, loading: true });
    try {
      const { items } = await getAdminMonitorDevices();
      // Só atualiza se o diálogo ainda está aberto: quem fechou durante o carregamento não o vê reabrir.
      setDevices((current) => (current ? { items, error: null, loading: false } : null));
    } catch (error) {
      setDevices((current) => (current ? { items: null, error, loading: false } : null));
    }
  };

  const actions = {
    onIgnore: (code) => changeCode(code, true),
    onRestore: (code) => changeCode(code, false),
    onDevices: openDevices,
  };

  return (
    <>
      <AdminPageHeader
        title="Monitoramento"
        subtitle="Como está o sistema de relance. Verde é tudo certo; amarelo pede atenção; vermelho é urgente."
        actions={(
          <button type="button" className="btn btn-primary admin-action" aria-disabled={monitor.loading} onClick={load}>
            <RotateCw aria-hidden="true" />{monitor.loading ? 'Atualizando…' : 'Atualizar agora'}
          </button>
        )}
      />
      <div className="monitor-controls">
        <AlertsControl permission={permission} onActivate={activate} />
        <p className="admin-updated">
          {monitor.updatedAt ? formatUpdatedAt(monitor.updatedAt) : 'Carregando…'}
          {visible ? ' Atualiza sozinho a cada 30 segundos.' : ' Atualização pausada com a página fechada.'}
        </p>
        <p className="admin-health-note" role="status" aria-live="polite">{note}</p>
      </div>
      <AdminAsync state={{ ...monitor, reload: load }} rows={4}>
        {(current) => <MonitorBody data={current} actions={actions} busyCode={busyCode} />}
      </AdminAsync>
      {devices && <DevicesDialog state={devices} onClose={() => setDevices(null)} />}
    </>
  );
}
