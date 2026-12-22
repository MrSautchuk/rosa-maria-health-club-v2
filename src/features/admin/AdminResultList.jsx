// Lista do painel: tabela no computador e cartões no celular (nunca tabela com rolagem horizontal).
// O detalhe abre dentro da própria lista: na tabela numa linha extra, no cartão dentro do cartão.
import { Fragment } from 'react';
import { useMediaQuery } from '../../lib/hooks.js';

const WIDE = '(min-width: 1180px)';

export function AdminResultList({ caption, columns, items, renderCells, renderCard, expandedId = null, renderDetail }) {
  const wide = useMediaQuery(WIDE);
  const detailOf = (item) => (renderDetail && expandedId === item.id ? renderDetail(item) : null);

  if (!wide) {
    return (
      <ul className="admin-cards" aria-label={caption}>
        {items.map((item) => <li key={item.id}>{renderCard(item, detailOf(item))}</li>)}
      </ul>
    );
  }
  return (
    <table className="admin-table">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr>
      </thead>
      <tbody>
        {items.map((item) => {
          const detail = detailOf(item);
          return (
            <Fragment key={item.id}>
              <tr>{renderCells(item)}</tr>
              {detail && <tr className="admin-detail-row"><td colSpan={columns.length}>{detail}</td></tr>}
            </Fragment>
          );
        })}
      </tbody>
    </table>
  );
}
