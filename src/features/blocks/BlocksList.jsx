import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, Copy, Layers } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { api } from '../../lib/api.js';
import { useToast } from '../../components/Toast.jsx';
import { Async, PageHeader, EmptyState } from '../../components/ui.jsx';

export function BlocksList() {
  const state = useApi('/blocks');
  const toast = useToast();
  const navigate = useNavigate();
  const [showArchived, setShowArchived] = useState(false);

  async function duplicate(b) {
    try {
      const copy = await api.post(`/blocks/${b.id}/duplicate`);
      toast.success(`Cópia criada: ${copy.name}.`);
      navigate(`/treinos/${copy.id}`);
    } catch (e) { toast.error(e.message); }
  }

  return (
    <>
      <PageHeader title="Treinos" eyebrow="Prescrição de treino" subtitle="Conjuntos reutilizáveis de exercícios, com os parâmetros de cada um."
        actions={<Link className="btn btn-primary" to="/treinos/novo"><Plus aria-hidden="true" />Novo treino</Link>} />
      <Async state={state}>
        {(blocks) => {
          const visible = blocks.filter((b) => showArchived || b.active);
          const archived = blocks.length - blocks.filter((b) => b.active).length;
          return (
            <div className="stack">
              <div className="card">
                {visible.length === 0 ? (
                  <EmptyState icon={Layers} title="Nenhum treino criado" action={<Link className="btn btn-primary" to="/treinos/novo">Criar treino</Link>}>
                    Monte treinos como "Treino superior A" e associe aos alunos na programação semanal.
                  </EmptyState>
                ) : (
                  <div className="table-wrap">
                    <table className="table">
                      <thead><tr><th scope="col">Treino</th><th scope="col">Exercícios</th><th scope="col" className="right">Alunos</th><th scope="col" className="right"><span className="sr-only">Ações</span></th></tr></thead>
                      <tbody>
                        {visible.map((b) => (
                          <tr key={b.id} className="clickable" onClick={() => navigate(`/treinos/${b.id}`)}>
                            <td>
                              <Link className="row-link" to={`/treinos/${b.id}`} onClick={(e) => e.stopPropagation()}>{b.name}</Link>
                              {!b.active && <span className="tag" style={{ marginLeft: 8 }}>Arquivado</span>}
                              {b.notes && <div className="small muted">{b.notes}</div>}
                            </td>
                            <td className="small">{b.items.map((i) => i.exercise_name).join(' · ')}</td>
                            <td className="right num">{b.student_count}</td>
                            <td className="right">
                              <button className="btn btn-ghost btn-sm" onClick={(e) => { e.stopPropagation(); duplicate(b); }}>
                                <Copy aria-hidden="true" />Duplicar
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              {archived > 0 && (
                <label className="check small"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />Mostrar treinos arquivados ({archived})</label>
              )}
            </div>
          );
        }}
      </Async>
    </>
  );
}
