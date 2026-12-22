// Resultado de lista paginada (auditoria e erros): carregando, falha, vazio, a lista e "Mostrar mais registros".
import { EmptyState, Loading } from '../../components/ui.jsx';
import { AdminResultList } from './AdminResultList.jsx';
import { LoadError } from './AdminStatus.jsx';

export function PagedResults({ list, onRetry, onMore, emptyTitle, emptyText, ...listProps }) {
  if (list.loading && !list.items.length) return <Loading rows={4} label="Carregando…" />;
  if (list.error && !list.items.length) return <LoadError error={list.error} onRetry={onRetry} />;
  if (!list.items.length) return <EmptyState title={emptyTitle}>{emptyText}</EmptyState>;
  return (
    <>
      <AdminResultList items={list.items} {...listProps} />
      {list.hasMore && (
        <div className="admin-more">
          <button type="button" className="btn btn-secondary admin-action" aria-disabled={list.loading}
            onClick={() => { if (!list.loading) onMore(); }}>
            {list.loading ? 'Carregando…' : 'Mostrar mais registros'}
          </button>
        </div>
      )}
    </>
  );
}
