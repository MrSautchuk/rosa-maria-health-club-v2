// Seções somente leitura da ficha da nutricionista (abas): avaliações e medidas, anamnese com PAR-Q e restrições.
// Só mostra o que a API devolve (lista explícita no servidor). Sem botão de editar. Rótulos da anamnese vêm do
// modelo atual (anamnesis_schema); chave que saiu do modelo ganha um rótulo genérico.
import { useState } from 'react';
import { TabBar, TabPanel } from '../../components/TabBar.jsx';
import { EmptyState } from '../../components/ui.jsx';
import { PARQ_QUESTIONS, SEVERITY_LABEL } from '../../../shared/domain/health.js';
import { formatNumber } from '../../../shared/domain/evolution.js';
import {
  formatarData, rotuloDaPergunta, rotuloResposta,
} from '../../lib/portal-nutri-formato.js';

const ID = 'ficha';
const TABS = [
  { id: 'avaliacoes', label: 'Avaliações e medidas' },
  { id: 'anamnese', label: 'Anamnese e PAR-Q' },
  { id: 'restricoes', label: 'Restrições físicas' },
];

/** Três seções em abas; o conteúdo de cada uma fica nas funções abaixo. */
export function SecoesDaFicha({ ficha }) {
  const [aba, setAba] = useState('avaliacoes');
  return (
    <>
      <TabBar idPrefix={ID} label="Seções da ficha" tabs={TABS} value={aba} onChange={setAba} />
      <TabPanel idPrefix={ID} id="avaliacoes" hidden={aba !== 'avaliacoes'}>
        <AvaliacoesEMedidas assessments={ficha.assessments} measurementTypes={ficha.measurement_types} />
      </TabPanel>
      <TabPanel idPrefix={ID} id="anamnese" hidden={aba !== 'anamnese'}>
        <AnamneseEParq anamnesis={ficha.anamnesis} schema={ficha.anamnesis_schema} />
      </TabPanel>
      <TabPanel idPrefix={ID} id="restricoes" hidden={aba !== 'restricoes'}>
        <RestricoesFisicas restrictions={ficha.restrictions} />
      </TabPanel>
    </>
  );
}

/** Colunas só para medidas que têm algum valor (inclusive as desativadas), mais recentes primeiro. */
export function AvaliacoesEMedidas({ assessments, measurementTypes }) {
  if (assessments.length === 0) {
    return <EmptyState title="Nenhuma avaliação registrada">Quando a personal registrar uma avaliação, ela aparece aqui.</EmptyState>;
  }
  const comValor = (tipo) => assessments.some((a) => a.values[tipo.id] != null && a.values[tipo.id] !== '');
  const colunas = measurementTypes.filter(comValor);
  const recentes = [...assessments].sort((a, b) => b.date.localeCompare(a.date));
  return (
    <div className="table-wrap">
      <table className="table">
        <caption className="sr-only">Avaliações do aluno, da mais recente para a mais antiga</caption>
        <thead>
          <tr>
            <th scope="col">Data</th>
            {colunas.map((tipo) => (
              <th scope="col" key={tipo.id}>{tipo.unit ? `${tipo.name} (${tipo.unit})` : tipo.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {recentes.map((a) => (
            <tr key={a.id}>
              <td className="num">{formatarData(a.date)}</td>
              {colunas.map((tipo) => (
                <td className="num" key={tipo.id}>
                  {a.values[tipo.id] != null && a.values[tipo.id] !== '' ? formatNumber(a.values[tipo.id], 2) : '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Um item "pergunta: resposta" dentro de uma lista de definições. */
function Resposta({ pergunta, valor }) {
  return (
    <div>
      <dt>{pergunta}</dt>
      <dd>{valor}</dd>
    </div>
  );
}

function ParqPerguntas({ anamnesis }) {
  // Sem data de preenchimento, o PAR-Q não foi respondido: "Não" seria mentira (T-36.23).
  const preenchido = Boolean(anamnesis.parq_date);
  return (
    <>
      <h2 className="nutri-subtitulo">PAR-Q</h2>
      <p className="muted">{preenchido ? `Preenchido em ${formatarData(anamnesis.parq_date)}.` : 'PAR-Q ainda não preenchido.'}</p>
      {anamnesis.parq_alert && (
        <p className="notice notice-warning nutri-aviso" role="note">Há respostas positivas no PAR-Q e não há liberação médica.</p>
      )}
      <dl className="nutri-dados nutri-perguntas">
        {PARQ_QUESTIONS.map((q) => (
          <Resposta key={q.key} pergunta={q.label} valor={preenchido ? rotuloResposta(anamnesis.parq[q.key]) : 'Não respondido'} />
        ))}
      </dl>
      <h2 className="nutri-subtitulo">Liberação médica</h2>
      <p>{anamnesis.medical_clearance ? 'Sim' : 'Não'}</p>
    </>
  );
}

/** Respostas do modelo atual, e respostas antigas cuja pergunta já saiu do modelo (com valor preenchido). */
function RespostasDaAnamnese({ anamnesis, schema }) {
  const campos = (schema ?? []).filter((f) => f.active !== false);
  const chavesDoModelo = new Set(campos.map((f) => f.key));
  const respostas = anamnesis.answers ?? {};
  const foraDoModelo = Object.keys(respostas).filter((k) => !chavesDoModelo.has(k) && rotuloResposta(respostas[k]) !== 'Não respondido');
  return (
    <dl className="nutri-dados nutri-perguntas">
      {campos.map((campo) => {
        const valor = respostas[campo.key];
        const texto = campo.type === 'date' ? formatarData(valor) : rotuloResposta(valor);
        return <Resposta key={campo.key} pergunta={campo.label} valor={texto} />;
      })}
      {foraDoModelo.map((chave) => (
        <Resposta key={chave} pergunta={rotuloDaPergunta(schema, chave)} valor={rotuloResposta(respostas[chave])} />
      ))}
    </dl>
  );
}

export function AnamneseEParq({ anamnesis, schema }) {
  return (
    <div className="stack">
      <ParqPerguntas anamnesis={anamnesis} />
      <h2 className="nutri-subtitulo">Ficha de anamnese</h2>
      <RespostasDaAnamnese anamnesis={anamnesis} schema={schema} />
    </div>
  );
}

export function RestricoesFisicas({ restrictions }) {
  if (restrictions.length === 0) {
    return <EmptyState title="Nenhuma restrição registrada">Restrições físicas do aluno aparecem aqui.</EmptyState>;
  }
  return (
    <ul className="nutri-lista">
      {restrictions.map((r) => (
        <li key={r.id} className="nutri-card">
          <h2 className="nutri-subtitulo">{r.title}</h2>
          <p className="muted">
            {[r.region, SEVERITY_LABEL[r.severity]].filter(Boolean).join(' · ')} · {r.active ? 'Ativa' : 'Inativa'}
          </p>
          <p>
            Exercícios contraindicados: {r.contraindicated_exercises.length > 0
              ? r.contraindicated_exercises.map((e) => e.name).join(', ')
              : 'nenhum marcado'}.
          </p>
        </li>
      ))}
    </ul>
  );
}
