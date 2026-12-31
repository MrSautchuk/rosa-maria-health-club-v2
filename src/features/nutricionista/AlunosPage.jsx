// Busca de alunos da nutricionista (/nutricionista/alunos; portal F1, decisão D3, 31/12/2026). Procura por nome,
// código RM-XXXX ou telefone (a API decide o tipo pelo texto). Cada resultado abre a ficha somente leitura.
// O resumo da busca fica em uma região aria-live que nunca sai da tela: só o texto muda.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import { Field, EmptyState } from '../../components/ui.jsx';
import { NutriShell } from './NutriShell.jsx';
import { useConsultaNutri, useValorComAtraso } from './use-consulta-nutri.js';
import { LIMITE_BUSCA, normalizarBusca, resumoDaBusca } from '../../lib/portal-nutri-formato.js';

const ATRASO_BUSCA_MS = 300;

function anuncioDa(consulta, total) {
  if (consulta.status === 'erro') return 'Não deu para buscar os alunos. Tente de novo.';
  if (consulta.status === 'carregando') return 'Buscando alunos…';
  return resumoDaBusca(total);
}

export function AlunosPage({ framed = false }) {
  const [texto, setTexto] = useState('');
  const termo = useValorComAtraso(normalizarBusca(texto), ATRASO_BUSCA_MS);
  const consulta = useConsultaNutri(`/nutritionist/students?q=${encodeURIComponent(termo)}`);
  const alunos = consulta.status === 'ok' ? consulta.data.items : [];

  return (
    <NutriShell framed={framed}>
      <h1 className="nutri-title">Buscar aluno</h1>
      <p className="muted">Procure pelo nome, pelo código RM ou pelo telefone.</p>
      <div className="nutri-busca">
        <Field label="Buscar aluno" hint="Nome, código RM-0001 ou telefone com DDD.">
          {(a) => (
            <input
              {...a}
              type="search"
              className="input"
              autoComplete="off"
              enterKeyHint="search"
              maxLength={LIMITE_BUSCA}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
            />
          )}
        </Field>
      </div>
      <p className="muted nutri-resumo" role="status" aria-live="polite">{anuncioDa(consulta, alunos.length)}</p>
      {consulta.status === 'erro' && (
        <div className="notice notice-danger nutri-aviso">
          <p>Não deu para buscar os alunos. Verifique a conexão e tente de novo.</p>
          <button type="button" className="btn btn-secondary btn-lg" onClick={consulta.reload}>Tentar de novo</button>
        </div>
      )}
      {consulta.status === 'ok' && alunos.length === 0 && (
        <EmptyState icon={Users} title={termo ? 'Nenhum aluno encontrado' : 'Nenhum aluno cadastrado'}>
          {termo ? 'Confira a grafia, o código RM-0001 ou o telefone com DDD.' : 'Os alunos aparecem aqui depois do cadastro pela personal.'}
        </EmptyState>
      )}
      {alunos.length > 0 && (
        <ul className="nutri-lista">
          {alunos.map((aluno) => (
            <li key={aluno.id}>
              <Link className="nutri-aluno" to={`/nutricionista/alunos/${aluno.id}`}>
                <span className="nutri-aluno-nome">{aluno.name}</span>
                <span className="nutri-aluno-dados muted">
                  {aluno.internal_code} · {aluno.phone || 'Sem telefone'}
                </span>
                {!aluno.active && <span className="tag">Inativo</span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </NutriShell>
  );
}
