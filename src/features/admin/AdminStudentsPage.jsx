// Alunos (exclusão pelo superuser, decisão do Allan, 22/12/2026): busca por nome, lista e "Excluir aluno".
// A lista é enxuta (nome e situação): nada de telefone, anamnese ou agenda aparece aqui.
import { useEffect, useState } from 'react';
import { Field, EmptyState, Loading } from '../../components/ui.jsx';
import { useToast } from '../../components/Toast.jsx';
import { AdminPageHeader } from './AdminLayout.jsx';
import { AdminResultList } from './AdminResultList.jsx';
import { LoadError } from './AdminStatus.jsx';
import { StudentDeleteDialog } from './StudentDeleteDialog.jsx';
import { listAdminStudents } from './admin-api.js';

const COLUMNS = ['Nome', 'Situação', 'Ações'];
const situacao = (student) => (student.active ? 'Ativo' : 'Inativo');

// Lista do servidor, refeita a cada busca (respostas antigas não sobrescrevem as novas).
function useAdminStudents(busca) {
  const [state, setState] = useState({ items: [], error: null, loading: true });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true }));
    listAdminStudents(busca)
      .then((data) => { if (live) setState({ items: data.items, error: null, loading: false }); })
      .catch((error) => { if (live) setState((s) => ({ ...s, error, loading: false })); });
    return () => { live = false; };
  }, [busca, version]);
  return { ...state, reload: () => setVersion((v) => v + 1) };
}

function DeleteButton({ student, onDelete }) {
  return (
    <button type="button" className="btn btn-danger admin-action" aria-label={`Excluir aluno ${student.name}`}
      onClick={() => onDelete(student)}>Excluir aluno</button>
  );
}

function StudentBody({ state, busca, onDelete }) {
  if (state.loading && !state.items.length) return <Loading rows={4} label="Carregando alunos…" />;
  if (state.error && !state.items.length) {
    return <LoadError error={state.error} onRetry={state.reload} fallback="Não deu para carregar a lista de alunos." />;
  }
  if (!state.items.length) {
    if (busca) return <p className="admin-footnote">Nenhum aluno com esse nome.</p>;
    return <EmptyState title="Nenhum aluno cadastrado ainda." />;
  }
  return (
    <AdminResultList caption="Alunos cadastrados" columns={COLUMNS} items={state.items}
      renderCells={(student) => (
        <>
          <td>{student.name}</td>
          <td>{situacao(student)}</td>
          <td><DeleteButton student={student} onDelete={onDelete} /></td>
        </>
      )}
      renderCard={(student) => (
        <article className="admin-card">
          <h3>{student.name}</h3>
          <dl className="admin-dl">
            <div><dt>Situação</dt><dd>{situacao(student)}</dd></div>
          </dl>
          <DeleteButton student={student} onDelete={onDelete} />
        </article>
      )} />
  );
}

export function AdminStudentsPage() {
  const toast = useToast();
  const [query, setQuery] = useState('');
  const busca = query.trim();
  const students = useAdminStudents(busca);
  const [target, setTarget] = useState(null);

  function finish(result) {
    const name = target?.name;
    setTarget(null);
    if (result?.fotos_nao_removidas > 0) {
      toast.error(`${name} foi excluído, mas ${result.fotos_nao_removidas} foto(s) não saíram do disco. Avise o suporte.`);
    } else {
      toast.success(`${name} foi excluído.`);
    }
    students.reload();
  }

  return (
    <>
      <AdminPageHeader title="Alunos"
        subtitle="Excluir apaga o aluno e tudo o que é dele. Para só tirar da agenda, a personal pode inativar." />
      <div className="admin-toolbar">
        <Field label="Buscar aluno">
          {(a) => <input {...a} className="input" type="search" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />}
        </Field>
      </div>
      <StudentBody state={students} busca={busca} onDelete={setTarget} />
      {target && <StudentDeleteDialog student={target} onClose={() => setTarget(null)} onDone={finish} />}
    </>
  );
}
