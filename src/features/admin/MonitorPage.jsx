// Monitoramento do painel (robô sentinela, /admin/monitoramento). Semáforo por item com cor, ícone e texto.
// Atualiza sozinho a cada 30 s só com a página visível. Avisos no celular pela Notification API, com a página
// aberta: a permissão é pedida só pelo botão "Ativar avisos", e só avisa quando um item piora.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { BellRing, CircleAlert, CircleCheck, OctagonAlert, RotateCw } from 'lucide-react';
import { AdminPageHeader } from './AdminLayout.jsx';
import { AdminAsync } from './AdminStatus.jsx';
import { getAdminMonitor } from './admin-api.js';
import { formatUpdatedAt } from './admin-format.js';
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

function ItemCard({ item }) {
  const titleId = useId();
  const Icon = STATUS_ICON[item.status];
  return (
    <article className={`monitor-card monitor-${item.status}`} aria-labelledby={titleId}>
      <h2 id={titleId} className="monitor-card-title">{item.title}</h2>
      <p className="monitor-status"><Icon aria-hidden="true" />{STATUS_WORD[item.status]}</p>
      <p className="admin-health-note">{item.summary}</p>
      {item.action && <p className="monitor-action"><strong>O que fazer:</strong> {item.action}</p>}
    </article>
  );
}

function MonitorBody({ data }) {
  return (
    <>
      <OverallBanner overall={data.overall} />
      <div className="monitor-grid">
        {data.items.map((item) => <ItemCard key={item.id} item={item} />)}
      </div>
    </>
  );
}

export function MonitorPage() {
  const monitor = useMonitor();
  const visible = usePageVisible();
  const [permission, setPermission] = useState(() => (canNotify() ? Notification.permission : 'unsupported'));
  const [note, setNote] = useState('');
  const previous = useRef(null);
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

  const activate = async () => {
    if (!canNotify()) return;
    const answer = await Notification.requestPermission();
    setPermission(answer);
    setNote(answer === 'granted' ? 'Avisos ativados.' : '');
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
        {(current) => <MonitorBody data={current} />}
      </AdminAsync>
    </>
  );
}
