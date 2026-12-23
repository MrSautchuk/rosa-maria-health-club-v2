import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Search, Dumbbell } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { Async, PageHeader, EmptyState, Thumb } from '../../components/ui.jsx';

export function ExercisesList() {
  const state = useApi('/exercises');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const navigate = useNavigate();

  const list = useMemo(() => {
    const term = q.trim().toLocaleLowerCase('pt-BR');
    return (state.data?.items ?? []).filter((e) =>
      (!cat || e.category === cat) && (!term || e.name.toLocaleLowerCase('pt-BR').includes(term)));
  }, [state.data, q, cat]);

  return (
    <>
      <PageHeader title="Exercícios" eyebrow="Biblioteca de aparelhos" subtitle="Biblioteca de exercícios. Séries, repetições e carga são definidas dentro de cada treino."
        actions={<Link className="btn btn-primary" to="/exercicios/novo"><Plus aria-hidden="true" />Novo exercício</Link>} />
      <div className="toolbar">
        <div className="search">
          <Search aria-hidden="true" />
          <input className="input" type="search" placeholder="Buscar exercício" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar exercício" />
        </div>
        <select className="select" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filtrar por grupo muscular">
          <option value="">Todos os grupos</option>
          {(state.data?.categories ?? []).map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <Async state={state}>
        {() => (
          <div className="card">
            {list.length === 0 ? (
              <EmptyState icon={Dumbbell} title={q || cat ? 'Nenhum exercício encontrado' : 'Nenhum exercício cadastrado'}
                action={!q && !cat && <Link className="btn btn-primary" to="/exercicios/novo">Cadastrar exercício</Link>} />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th scope="col" style={{ width: 72 }}><span className="sr-only">Foto</span></th><th scope="col">Exercício</th><th scope="col">Grupo muscular</th><th scope="col" className="right">Em treinos</th></tr></thead>
                  <tbody>
                    {list.map((e) => (
                      <tr key={e.id} className="clickable" onClick={() => navigate(`/exercicios/${e.id}`)}>
                        <td><Thumb photo={e.photo} alt={`Aparelho: ${e.name}`} /></td>
                        <td>
                          <Link className="row-link" to={`/exercicios/${e.id}`} onClick={(ev) => ev.stopPropagation()}>{e.name}</Link>
                          {!e.active && <span className="tag" style={{ marginLeft: 8 }}>Arquivado</span>}
                          {e.description && <div className="small muted">{e.description}</div>}
                        </td>
                        <td>{e.category || <span className="muted">—</span>}</td>
                        <td className="right num">{e.block_count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Async>
    </>
  );
}
