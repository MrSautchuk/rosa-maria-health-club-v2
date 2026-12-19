import { TrendingUp } from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { Async } from '../../components/ui.jsx';
import { LineChart } from '../../components/LineChart.jsx';
import { formatNumber, formatSigned } from '../../../shared/domain/evolution.js';
import { formatDateBR } from '../../../shared/domain/time.js';

export function LoadProgressionPanel({ studentId }) {
  const prog = useApi(`/students/${studentId}/progression`);

  return (
    <Async state={prog} rows={3}>
      {(items) => {
        const list = items ?? [];
        const withLoad = list.filter((it) => it.last?.load || it.points.length > 0);
        return (
          <section className="card" aria-labelledby="h-load-prog" style={{ marginBottom: 20 }}>
            <div className="card-head">
              <div>
                <h2 id="h-load-prog" className="row" style={{ gap: 8 }}>
                  <TrendingUp size={18} aria-hidden="true" style={{ color: 'var(--gold-on-dark)' }} />
                  Progressão de carga por exercício
                </h2>
                <p className="small muted" style={{ marginTop: 2 }}>
                  Cargas reais registradas em cada aula (ajustes feitos no atendimento não alteram o treino padrão).
                </p>
              </div>
              {withLoad.length > 0 && <span className="tag tag-gold num">{withLoad.length} exercício(s)</span>}
            </div>

            <div className="card-body">
              {withLoad.length === 0 ? (
                <p className="small muted">
                  Ainda não há cargas registradas nas execuções deste aluno. Ao marcar exercícios concluídos com carga informada, a evolução aparece aqui.
                </p>
              ) : (
                <div className="metric-grid">
                  {withLoad.map((it) => (
                    <div key={it.exercise_id} className="card metric">
                      <div className="metric-head">
                        <span className="metric-name">{it.exercise_name}</span>
                        <span className="xs muted num">{it.sessions} aula(s)</span>
                      </div>
                      <div className="metric-value">
                        {it.last.numeric_load != null ? (
                          <>
                            {formatNumber(it.last.numeric_load)} <small>kg</small>
                          </>
                        ) : (
                          <span style={{ fontSize: 'var(--fs-md)' }}>{it.last.load || '—'}</span>
                        )}
                      </div>
                      <div className="metric-variation small">
                        {it.variation ? (
                          <span className="num">
                            {formatSigned(it.variation.absolute)} kg
                            {it.variation.percent != null && <span className="muted"> ({formatSigned(it.variation.percent)}%)</span>}
                            {' · '}desde {formatDateBR(it.first.date)}
                          </span>
                        ) : it.last.sets && it.last.reps ? (
                          <span className="num">
                            {it.last.sets} × {it.last.reps} · em {formatDateBR(it.last.date)}
                          </span>
                        ) : (
                          <span>Registrado em {formatDateBR(it.last.date)}</span>
                        )}
                        {it.best_load != null && it.points.length >= 2 && (
                          <div className="xs muted num" style={{ marginTop: 2 }}>
                            Recorde: {formatNumber(it.best_load)} kg
                          </div>
                        )}
                      </div>
                      {it.points.length >= 2 && (
                        <LineChart points={it.points} unit="kg" label={it.exercise_name} />
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        );
      }}
    </Async>
  );
}
