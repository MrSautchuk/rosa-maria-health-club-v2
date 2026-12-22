// Auditoria (W19): quem fez o quê e quando nas ações importantes. O endereço de origem só aparece no detalhe.
import { useEffect, useId, useState } from 'react';
import { Field } from '../../components/ui.jsx';
import { AdminPageHeader } from './AdminLayout.jsx';
import { AdminFilterBar } from './AdminFilterBar.jsx';
import { DateRangeFields, PersonField } from './AdminFilterFields.jsx';
import { PagedResults } from './PagedResults.jsx';
import { DetailToggle } from './AdminStatus.jsx';
import { useAdminUsers, usePagedList } from './admin-hooks.js';
import { listAdminAudit } from './admin-api.js';
import {
  ACTION_OPTIONS, actionLabel, actorLabel, countFilters, formatDayTimeAt, summarize, targetLabel,
} from './admin-format.js';
import { dateRangeError } from './admin-rules.js';

const EMPTY = { action: '', user: '', from: '', to: '' };
const COLUMNS = ['Quando', 'Quem', 'Ação', 'Alvo', 'Detalhes'];
const fetchPage = (filters, offset) => listAdminAudit(filters, offset);

function AuditDetail({ id, item }) {
  return (
    <div id={id} className="admin-detail">
      <p>Detalhe: {item.detail || '—'}</p>
      <p>Endereço de origem: <span className="num">{item.ip || '—'}</span></p>
    </div>
  );
}

function ActionField({ value, onChange }) {
  return (
    <Field label="Ação">
      {(a) => (
        <select {...a} className="select" value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">Todas as ações</option>
          {ACTION_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      )}
    </Field>
  );
}

export function AuditPage() {
  const { users } = useAdminUsers();
  const list = usePagedList(fetchPage);
  const { search, loadMore } = list;
  const [draft, setDraft] = useState(EMPTY);
  const [applied, setApplied] = useState(EMPTY);
  const [openId, setOpenId] = useState(null);
  const [rangeError, setRangeError] = useState(null);
  const idBase = useId();

  useEffect(() => { search(applied); }, [applied, search]);

  const setField = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const detailId = (id) => `${idBase}-detail-${id}`;
  const toggle = (id) => setOpenId((current) => (current === id ? null : id));

  function apply() {
    const error = dateRangeError(draft.from, draft.to);
    setRangeError(error);
    if (error) return;
    setOpenId(null);
    setApplied({ ...draft });
  }

  function clear() {
    setRangeError(null);
    setOpenId(null);
    setDraft(EMPTY);
    setApplied(EMPTY);
  }

  const toggleFor = (item) => (
    <DetailToggle open={openId === item.id} controlsId={detailId(item.id)}
      subject={`da ação ${actionLabel(item.action)}`} onToggle={() => toggle(item.id)} />
  );

  const renderCells = (item) => (
    <>
      <td className="num">{formatDayTimeAt(item.at)}</td>
      <td>{actorLabel(item.actor_username, item.actor_role)}</td>
      <td>{actionLabel(item.action)}</td>
      <td>{targetLabel(item.target_type, item.target_id)}</td>
      <td>
        <span className="admin-summary">{summarize(item.detail)}</span> {toggleFor(item)}
      </td>
    </>
  );

  const renderCard = (item, detail) => (
    <article className="admin-card">
      <header className="admin-card-head">
        <strong>{actionLabel(item.action)}</strong>
        <span className="num">{formatDayTimeAt(item.at)}</span>
      </header>
      <dl className="admin-dl">
        <div><dt>Quem</dt><dd>{actorLabel(item.actor_username, item.actor_role)}</dd></div>
        <div><dt>Alvo</dt><dd>{targetLabel(item.target_type, item.target_id)}</dd></div>
      </dl>
      {toggleFor(item)}
      {detail}
    </article>
  );

  return (
    <>
      <AdminPageHeader title="Auditoria" subtitle="Quem fez o quê e quando nas ações importantes." />
      <AdminFilterBar count={countFilters(applied)} onApply={apply} onClear={clear}>
        <ActionField value={draft.action} onChange={(value) => setField('action', value)} />
        <PersonField users={users} value={draft.user} onChange={(value) => setField('user', value)} />
        <DateRangeFields draft={draft} onField={setField} error={rangeError} />
      </AdminFilterBar>
      <PagedResults
        list={list}
        onRetry={() => search(applied)}
        onMore={() => loadMore(applied)}
        emptyTitle="Nenhuma ação neste período."
        emptyText="Mude as datas ou limpe os filtros."
        caption="Trilha de auditoria"
        columns={COLUMNS}
        renderCells={renderCells}
        renderCard={renderCard}
        expandedId={openId}
        renderDetail={(item) => <AuditDetail id={detailId(item.id)} item={item} />}
      />
      <p className="admin-footnote">Esta lista não mostra senha, CPF nem dado de saúde. Fica guardada por 180 dias.</p>
    </>
  );
}
