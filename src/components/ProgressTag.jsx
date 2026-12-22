// Selo de andamento do treino (ADR-0008, CA-19.4): "1/2 exercícios" ou "Treino realizado".
// O texto vem do servidor (progress.label), para a tela e o servidor mostrarem a mesma conta.
import { Check } from 'lucide-react';
import { appointmentProgress } from '../../shared/domain/training-progress.js';

/** Selo do atendimento: soma os treinos (blocks) e mostra o andamento; sem exercício, não mostra nada. */
export function ProgressTag({ blocks = [] }) {
  const progress = appointmentProgress(blocks.map((b) => b.progress));
  if (progress.total === 0) return null;
  if (progress.complete) {
    return <span className="tag tag-success"><Check aria-hidden="true" />Treino realizado</span>;
  }
  const cls = progress.done > 0 ? 'tag tag-gold num' : 'tag tag-outline num';
  return <span className={cls}>{progress.label}</span>;
}
