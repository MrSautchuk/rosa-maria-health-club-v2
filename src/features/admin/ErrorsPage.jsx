// Erros (W20): procura pelo código que a pessoa viu na tela (ex.: AUTH-306). O detalhe abre na própria lista,
// porque o servidor não tem rota de detalhe por código (pergunta 5 do pacote).
// A quantidade por página (Mostrar até) vale só aqui e fica guardada no navegador (T-31).
import { useCallback, useEffect, useId, useState } from 'react';
import { Field } from '../../components/ui.jsx';
import { ItensPorPagina } from '../../components/ItensPorPagina.jsx';
import { AdminPageHeader } from './AdminLayout.jsx';
import { AdminFilterBar } from './AdminFilterBar.jsx';
import { DateRangeFields, PersonField } from './AdminFilterFields.jsx';
import { PagedResults } from './PagedResults.jsx';
import { CopyButton } from './AdminCopyButton.jsx';
import { DetailToggle } from './AdminStatus.jsx';
import { useAdminUsers, usePagedList } from './admin-hooks.js';
import { listAdminErrors } from './admin-api.js';
import { actorLabel, countFilters, formatDayTimeAt, routeLabel } from './admin-format.js';
import { dateRangeError } from './admin-rules.js';
import { armazenamentoLocal } from '../../lib/armazenamento-local.js';
import { gravarItensPorPagina, lerItensPorPagina, rotuloContador } from '../../lib/itens-por-pagina.js';

const EMPTY = { code: '', user: '', from: '', to: '' };
const COLUMNS = ['Código', 'Quando', 'Pessoa', 'Tela', 'Detalhes'];

function ErrorDetail({ id, item }) {
  return (
    <div id={id} className="admin-detail">
      <p>Número do pedido: <span className="num admin-request">{item.request_id || '—'}</span></p>
      {item.request_id && (
        <CopyButton value={item.request_id} copyText="Copiar número do pedido" doneText="Copiado ✓"
          announce="Número copiado." failText="Não deu para copiar. Selecione o número e anote à mão." />
      )}
      <p>Resposta do sistema: {item.status}</p>
      <p>Mensagem: {item.detail || '—'}</p>
    </div>
  );
}

export function ErrorsPage() {
  const idBase = useId();
  const { users } = useAdminUsers();
  const [itensPorPagina, setItensPorPagina] = useState(() => lerItensPorPagina(armazenamentoLocal()));
  // Trocar a quantidade muda fetchPage, o que refaz a busca desde a primeira página (efeito abaixo).
  const fetchPage = useCallback((filters, offset) => listAdminErrors(filters, offset, itensPorPagina), [itensPorPagina]);
  const list = usePagedList(fetchPage);
  const { search, loadMore } = list;
  const [draft, setDraft] = useState(EMPTY);
  const [applied, setApplied] = useState(EMPTY);
  const [openId, setOpenId] = useState(null);
  const [rangeError, setRangeError] = useState(null);

  useEffect(() => { search(applied); }, [applied, search]);

  const setField = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
  const detailId = (id) => `${idBase}-detail-${id}`;
  const toggle = (id) => setOpenId((current) => (current === id ? null : id));

  function apply() {
    const error = dateRangeError(draft.from, draft.to);
    setRangeError(error);
    if (error) return;
    setOpenId(null);
    setApplied({ ...draft, code: draft.code.trim() });
  }

  function clear() {
    setRangeError(null);
    setOpenId(null);
    setDraft(EMPTY);
    setApplied(EMPTY);
  }

  function changeItensPorPagina(value) {
    setOpenId(null);
    setItensPorPagina(gravarItensPorPagina(armazenamentoLocal(), value));
  }

  const renderCells = (item) => (
    <>
      <td><span className="tag tag-outline num admin-code">{item.code}</span></td>
      <td className="num">{formatDayTimeAt(item.at)}</td>
      <td>{actorLabel(item.username, item.role_code)}</td>
      <td>{routeLabel(item.route)}</td>
      <td>
        <DetailToggle open={openId === item.id} controlsId={detailId(item.id)}
          subject={`do erro ${item.code}`} onToggle={() => toggle(item.id)} />
      </td>
    </>
  );

  const renderCard = (item, detail) => (
    <article className="admin-card">
      <header className="admin-card-head">
        <span className="tag tag-outline num admin-code">{item.code}</span>
        <span className="num">{formatDayTimeAt(item.at)}</span>
      </header>
      <dl className="admin-dl">
        <div><dt>Pessoa</dt><dd>{actorLabel(item.username, item.role_code)}</dd></div>
        <div><dt>Tela</dt><dd>{routeLabel(item.route)}</dd></div>
      </dl>
      <DetailToggle open={openId === item.id} controlsId={detailId(item.id)}
        subject={`do erro ${item.code}`} onToggle={() => toggle(item.id)} />
      {detail}
    </article>
  );

  return (
    <>
      <AdminPageHeader title="Erros" subtitle="Procure pelo código que a pessoa viu na tela." />
      <AdminFilterBar count={countFilters(applied)} onApply={apply} onClear={clear}>
        <Field label="Código" hint="Ex.: AUTH-306">
          {(a) => (
            <input {...a} className="input num" type="text" autoComplete="off" spellCheck={false}
              value={draft.code} onChange={(e) => setField('code', e.target.value)} />
          )}
        </Field>
        <PersonField users={users} value={draft.user} onChange={(value) => setField('user', value)} />
        <DateRangeFields draft={draft} onField={setField} error={rangeError} />
      </AdminFilterBar>
      <div className="admin-list-toolbar">
        <p className="admin-counter">{rotuloContador(list.items.length)}</p>
        <ItensPorPagina value={itensPorPagina} onChange={changeItensPorPagina} />
      </div>
      <PagedResults
        list={list}
        onRetry={() => search(applied)}
        onMore={() => loadMore(applied)}
        emptyTitle="Nenhum erro neste período."
        emptyText="Se a pessoa viu um código na tela, digite-o no campo Código."
        caption="Erros registrados"
        columns={COLUMNS}
        renderCells={renderCells}
        renderCard={renderCard}
        expandedId={openId}
        renderDetail={(item) => <ErrorDetail id={detailId(item.id)} item={item} />}
      />
      <p className="admin-footnote">Os erros ficam guardados por 180 dias. Senha, CPF e dado de saúde não entram aqui.</p>
    </>
  );
}
