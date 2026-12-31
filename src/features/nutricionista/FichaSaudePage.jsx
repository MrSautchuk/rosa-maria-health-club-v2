// Ficha de saúde somente leitura (/nutricionista/alunos/:id; portal F1, decisão D3, 31/12/2026). Não tem botão de
// editar. A busca de dados roda uma vez por aluno (cada leitura grava na auditoria); por isso o conteúdo é
// remontado com key={id} quando a rota muda, e a resposta de outro aluno nunca aparece aqui.
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { EmptyState } from '../../components/ui.jsx';
import { NutriShell } from './NutriShell.jsx';
import { SecoesDaFicha } from './FichaSecoes.jsx';
import { useConsultaNutri } from './use-consulta-nutri.js';
import { calcularIdade, formatarData } from '../../lib/portal-nutri-formato.js';

const VOLTAR = '/nutricionista/alunos';

function Voltar() {
  return <Link className="back-link" to={VOLTAR}><ArrowLeft aria-hidden="true" />Voltar para a busca</Link>;
}

function textoDaIdade(dataNascimento) {
  const idade = calcularIdade(dataNascimento);
  if (idade === null) return 'não informada';
  return idade === 1 ? '1 ano' : `${idade} anos`;
}

/** Identificação do aluno: nome, código RM, telefone, nascimento e idade (T-36.13 a T-36.15). */
function CabecalhoDoAluno({ aluno }) {
  return (
    <header className="stack-sm nutri-cabecalho">
      <h1 className="nutri-title">
        {aluno.name} {!aluno.active && <span className="tag">Inativo</span>}
      </h1>
      <dl className="nutri-dados">
        <div><dt>Código RM</dt><dd className="num">{aluno.internal_code}</dd></div>
        <div><dt>Telefone</dt><dd className="num">{aluno.phone || 'não informado'}</dd></div>
        <div><dt>Data de nascimento</dt><dd className="num">{formatarData(aluno.birth_date)}</dd></div>
        <div><dt>Idade</dt><dd>{textoDaIdade(aluno.birth_date)}</dd></div>
      </dl>
    </header>
  );
}

function FichaDoAluno({ id }) {
  const consulta = useConsultaNutri(`/nutritionist/students/${encodeURIComponent(id)}/health`);

  if (consulta.status === 'carregando') {
    return <p className="muted" role="status">Carregando a ficha…</p>;
  }
  if (consulta.status === 'erro') {
    if (consulta.error?.status === 404) {
      return (
        <EmptyState title="Aluno não encontrado" action={<Link className="btn btn-secondary btn-lg" to={VOLTAR}>Voltar para a busca</Link>}>
          Ele pode ter sido removido. Volte à busca e procure de novo.
        </EmptyState>
      );
    }
    return (
      <div className="notice notice-danger nutri-aviso">
        <p>Não deu para abrir a ficha. Verifique a conexão e tente de novo.</p>
        <button type="button" className="btn btn-secondary btn-lg" onClick={consulta.reload}>Tentar de novo</button>
      </div>
    );
  }
  return (
    <>
      <CabecalhoDoAluno aluno={consulta.data.student} />
      <SecoesDaFicha ficha={consulta.data} />
    </>
  );
}

export function FichaSaudePage({ framed = false }) {
  const { id } = useParams();
  return (
    <NutriShell framed={framed}>
      <Voltar />
      <FichaDoAluno key={id} id={id} />
    </NutriShell>
  );
}
