import { useEffect, useId, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle, ArrowLeft, Check, CircleDashed, Dumbbell, Inbox, PanelLeft, RotateCcw, ShieldAlert, X, CornerDownRight,
} from 'lucide-react';
import { photoUrl } from '../lib/api.js';
import { useSidebar } from '../features/shell/sidebar-context.js';

export function Monogram({ size = 38 }) {
  return <span className="monogram" style={{ width: size, height: size, fontSize: size * 0.56 }} aria-hidden="true">R</span>;
}

export function Brand({ to = '/', compact = false }) {
  return (
    <Link to={to} className="brand" aria-label="Rosa Maria Health Club — início">
      <Monogram size={compact ? 34 : 36} />
      {!compact && (
        <span className="brand-text">
          <span className="brand-name" style={{ display: 'block' }}>Rosa Maria</span>
          <span className="brand-sub">
            <Dumbbell aria-hidden="true" />HEALTH CLUB
          </span>
        </span>
      )}
    </Link>
  );
}

export function BrandPill({ to = '/' }) {
  return (
    <Link to={to} className="brand-pill" aria-label="Rosa Maria Health Club — início">
      <span className="brand-pill-mono" aria-hidden="true">R</span>
      <span className="brand-pill-text" aria-hidden="true">Rosa Maria Health Club</span>
    </Link>
  );
}

/**
 * Cabeçalho fino fixo da página: alternador da sidebar, voltar opcional,
 * título, etiqueta do dia e ações à direita.
 */
export function PageHeader({ title, subtitle, back, actions, eyebrow, stamp }) {
  const { collapsed, toggle } = useSidebar();
  return (
    <header className="page-head">
      <div className="band-main">
        <button
          type="button"
          className="sidebar-toggle"
          onClick={toggle}
          aria-label={collapsed ? 'Expandir menu lateral' : 'Recolher menu lateral'}
          title={collapsed ? 'Expandir menu' : 'Recolher menu'}
        >
          <PanelLeft aria-hidden="true" />
        </button>
        <span className="head-divider" aria-hidden="true" />
        <div className="band-titles">
          {back && <Link className="back-link" to={back.to}><ArrowLeft aria-hidden="true" />{back.label}</Link>}
          {eyebrow && <span className="eyebrow band-eyebrow">{eyebrow}</span>}
          <div className="band-title-row">
            <h1>{title}</h1>
            {stamp && <span className="stamp-pill num" aria-hidden="true">{stamp.wd} {stamp.dd}</span>}
          </div>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="band-actions">{actions}</div>}
    </header>
  );
}

/** Campo com rótulo, dica e erro associados por aria. */
export function Field({ label, optional, hint, error, children, className = '' }) {
  const id = useId();
  const describedBy = [hint && `${id}-hint`, error && `${id}-err`].filter(Boolean).join(' ') || undefined;
  const child = typeof children === 'function'
    ? children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? 'true' : undefined })
    : children;
  return (
    <div className={`field ${className}`}>
      <label className="field-label" htmlFor={id}>
        {label}{optional && <span className="opt"> (opcional)</span>}
      </label>
      {child}
      {hint && !error && <span className="field-hint" id={`${id}-hint`}>{hint}</span>}
      {error && <span className="field-error" id={`${id}-err`}><AlertCircle size={14} aria-hidden="true" />{error}</span>}
    </div>
  );
}

/** Diálogo nativo (foco preso, Esc fecha, acessível). */
export function Dialog({ open, onClose, title, children, footer, wide = false, labelledBy }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} className={`dialog ${wide ? 'dialog-wide' : ''}`} aria-labelledby={labelledBy ?? titleId}
      onCancel={(e) => { e.preventDefault(); onClose?.(); }}>
      {open && (
        <>
          <div className="dialog-head">
            <h2 id={titleId}>{title}</h2>
            <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label="Fechar"><X /></button>
          </div>
          <div className="dialog-body">{children}</div>
          {footer && <div className="dialog-foot">{footer}</div>}
        </>
      )}
    </dialog>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel, cancelLabel = 'Cancelar', danger, busy, onConfirm, onCancel }) {
  return (
    <Dialog open={open} onClose={onCancel} title={title}
      footer={<>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>{cancelLabel}</button>
        <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy} autoFocus>
          {busy && <span className="spinner" aria-hidden="true" />}{confirmLabel}
        </button>
      </>}>
      <div className="stack-sm">{typeof message === 'string' ? <p>{message}</p> : message}</div>
    </Dialog>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, children, action }) {
  return (
    <div className="empty">
      <Icon aria-hidden="true" />
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action}
    </div>
  );
}

/** Pips de ocupação — reforço visual; o número é sempre exibido ao lado. */
export function Pips({ used = 0, capacity = 0 }) {
  const total = Math.max(used, capacity);
  if (total > 12 || total === 0) return null;
  return (
    <span className="pips" aria-hidden="true">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`pip${i < used ? (i >= capacity ? ' over' : ' on') : ''}`} />
      ))}
    </span>
  );
}

/** Esqueleto com a forma real do conteúdo (linha de lista: miniatura + duas linhas). */
export function Loading({ rows = 4, label = 'Carregando…' }) {
  return (
    <div className="stack" role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="sk-row" aria-hidden="true">
          <span className="skeleton sk-avatar" />
          <span className="sk-lines">
            <span className="skeleton sk-line w1" />
            <span className="skeleton sk-line w2" />
          </span>
        </div>
      ))}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div className="notice notice-danger" role="alert">
      <AlertCircle aria-hidden="true" />
      <div className="grow stack-sm">
        <span>{error?.message ?? 'Não foi possível carregar.'}</span>
        {onRetry && <div><button className="btn btn-secondary btn-sm" onClick={() => onRetry()}>Tentar novamente</button></div>}
      </div>
    </div>
  );
}

/** Mostra carregando / erro / conteúdo. */
export function Async({ state, children, rows }) {
  if (state.loading && !state.data) return <Loading rows={rows} />;
  if (state.error && !state.data) return <ErrorState error={state.error} onRetry={state.reload} />;
  if (!state.data) return null;
  return children(state.data);
}

export function AttendanceTag({ status }) {
  if (status === 'presente') return <span className="tag tag-success"><Check aria-hidden="true" />Presente</span>;
  if (status === 'falta') return <span className="tag tag-danger"><X aria-hidden="true" strokeWidth={3} />Falta</span>;
  return <span className="tag tag-outline"><CircleDashed aria-hidden="true" />Pendente</span>;
}

export function RescheduleTag({ appt, short = false }) {
  if (appt.kind === 'remarcacao') {
    return (
      <span className="tag tag-info" title={appt.origin_date ? `Remarcação da falta de ${fmtShort(appt.origin_date)} às ${appt.origin_time}` : undefined}>
        <CornerDownRight aria-hidden="true" />Remarcação{!short && appt.origin_date ? ` · falta de ${fmtShort(appt.origin_date)} ${appt.origin_time}` : ''}
      </span>
    );
  }
  if (appt.rescheduled_id) {
    return <span className="tag tag-info"><RotateCcw aria-hidden="true" />Remarcado{!short ? ` p/ ${fmtShort(appt.rescheduled_date)} ${appt.rescheduled_time}` : ''}</span>;
  }
  return null;
}

export function ExecutionTag({ done, total, doneItems = 0, totalItems = 0 }) {
  if (!total) return null;
  if (done === total) return <span className="tag tag-success"><Check aria-hidden="true" />Treino realizado</span>;
  if (totalItems > 0 && doneItems > 0) return <span className="tag tag-gold num">{doneItems}/{totalItems} exercícios</span>;
  return <span className="tag tag-outline num">{done}/{total} {total === 1 ? 'treino' : 'treinos'}</span>;
}

export function HealthAlertBanner({ restrictions = [], parqAlert = false }) {
  if (!restrictions?.length && !parqAlert) return null;
  const high = parqAlert || restrictions.some((r) => r.severity === 'alta');
  return (
    <div className={`m-health-alert ${high ? 'is-high' : ''}`} role="note">
      <ShieldAlert aria-hidden="true" />
      <div className="grow stack-sm" style={{ gap: 4 }}>
        {parqAlert && (
          <div><strong>PAR-Q positivo sem liberação médica.</strong> Atenção antes de progredir cargas.</div>
        )}
        {restrictions.length > 0 && (
          <ul className="m-health-list">
            {restrictions.map((r) => (
              <li key={r.id}>
                <strong>{r.region ? `${r.region} — ` : ''}{r.title}</strong>
                {r.notes ? <span className="muted"> · {r.notes}</span> : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function Thumb({ photo, alt = '', large = false }) {
  const src = photoUrl(photo);
  return (
    <span className={`thumb ${large ? 'thumb-lg' : ''}`}>
      {src ? <img src={src} alt={alt} loading="lazy" /> : <Dumbbell aria-hidden="true" />}
    </span>
  );
}

export const initialsOf = (name) => String(name ?? '').split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');

const fmtShort = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
