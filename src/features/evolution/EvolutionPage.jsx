import { useSearchParams } from 'react-router-dom';
import { LineChart } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { PageHeader, EmptyState, Field } from '../../components/ui.jsx';
import { AssessmentsPanel } from './AssessmentsPanel.jsx';

export function EvolutionPage() {
  const students = useApi('/students');
  const [params, setParams] = useSearchParams();
  const id = params.get('aluno') ?? '';
  const active = (students.data ?? []).filter((s) => s.active || String(s.id) === id);
  return (
    <>
      <PageHeader title="Evolução física" eyebrow="Avaliações físicas" subtitle="Avaliações por aluno e comparação entre medidas." />
      <div className="card card-pad" style={{ marginBottom: 24, maxWidth: 480 }}>
        <Field label="Aluno">
          {(a) => (
            <select className="select" {...a} value={id} onChange={(e) => setParams(e.target.value ? { aluno: e.target.value } : {})}>
              <option value="">Escolha o aluno</option>
              {active.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
          )}
        </Field>
      </div>
      {id ? (
        <AssessmentsPanel
          key={id}
          studentId={Number(id)}
          assessmentReminder={active.find((s) => String(s.id) === id)?.assessment_reminder ?? null}
          onReminderChange={() => students.reload({ silent: true })}
        />
      )
        : <div className="card"><EmptyState icon={LineChart} title="Escolha um aluno">As avaliações registradas e os gráficos de evolução aparecem aqui.</EmptyState></div>}
    </>
  );
}
