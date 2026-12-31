// Hooks de dados do painel: lista completa de pessoas e listas paginadas (auditoria: 50 por vez; erros: conforme o seletor).
import { useCallback, useEffect, useRef, useState } from 'react';
import { listAdminUsers } from './admin-api.js';

/** Lista de pessoas (GET /admin/users). Respostas antigas não sobrescrevem as novas. */
export function useAdminUsers() {
  const [state, setState] = useState({ users: [], error: null, loading: true });
  const seq = useRef(0);
  const reload = useCallback(async () => {
    const id = ++seq.current;
    setState((s) => ({ ...s, loading: true }));
    try {
      const data = await listAdminUsers();
      if (id === seq.current) setState({ users: data.items, error: null, loading: false });
    } catch (error) {
      if (id === seq.current) setState((s) => ({ ...s, error, loading: false }));
    }
  }, []);
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload };
}

const EMPTY_PAGE = { items: [], error: null, loading: false, hasMore: false };

/**
 * Lista paginada: search(filtros) recomeça do zero; loadMore(filtros) acrescenta a próxima página.
 * fetchPage(filtros, offset) deve ser uma função estável (definida fora do componente).
 */
export function usePagedList(fetchPage) {
  const [state, setState] = useState(EMPTY_PAGE);
  const latest = useRef(state);
  latest.current = state;
  const seq = useRef(0);

  const run = useCallback(async (filters, append) => {
    const id = ++seq.current;
    const offset = append ? latest.current.items.length : 0;
    setState((s) => ({ ...s, loading: true, error: null, items: append ? s.items : [] }));
    try {
      const page = await fetchPage(filters, offset);
      if (id !== seq.current) return;
      const items = append ? [...latest.current.items, ...page.items] : page.items;
      setState({ items, error: null, loading: false, hasMore: page.items.length === page.limit });
    } catch (error) {
      if (id === seq.current) setState((s) => ({ ...s, error, loading: false }));
    }
  }, [fetchPage]);

  const search = useCallback((filters) => run(filters, false), [run]);
  const loadMore = useCallback((filters) => run(filters, true), [run]);
  return { ...state, search, loadMore };
}
