import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check, X, UserPlus, Layers, Smartphone, CornerDownRight, CalendarCheck, CalendarClock, Dumbbell, Users, TrendingUp, ClipboardCheck, Ruler,
} from 'lucide-react';
import { useApi } from '../../lib/hooks.js';
import { api } from '../../lib/api.js';
import { useToast } from '../../components/Toast.jsx';
import { Async, PageHeader, EmptyState, RescheduleTag, Pips, initialsOf } from '../../components/ui.jsx';
import { AreaTrendChart } from '../../components/LineChart.jsx';
import { BirthdaysCard } from './BirthdaysCard.jsx';
import { CONFLICT_TEXT } from '../../../shared/domain/conflict-texts.js';
import { addDays, formatDateLong, formatDateBR, WEEKDAYS_SHORT, weekdayOf } from '../../../shared/domain/time.js';

function NameStatus({ s }) {
  return (
    <span className="name-status">
      {s.attendance === 'presente' && <Check size={14} color="var(--success)" aria-label="presente" />}
      {s.attendance === 'falta' && <X size={14} color="var(--danger)" strokeWidth={3} aria-label="falta" />}
      <span style={s.attendance === 'falta' ? { textDecoration: 'line-through', color: 'var(--text-muted)' } : undefined}>{s.name}</span>
      {s.kind === 'remarcacao' && <CornerDownRight size={14} color="var(--info)" aria-label="remarcação" />}
    </span>
  );
}

function buildTrendSeries(rows, today, daysCount) {
  const start = addDays(today, -(daysCount - 1));
  const countsByDay = new Map();
  for (let i = 0; i < daysCount; i++) {
    countsByDay.set(addDays(start, i), { total: 0, present: 0 });
  }
  for (const row of rows ?? []) {
    const bucket = countsByDay.get(row.date);
    if (!bucket) continue;
    bucket.total += 1;
    if (row.attendance === 'presente') bucket.present += 1;
  }
  const labels = [];
  const dates = [];
  const totalValues = [];
  const presentValues = [];
  for (const [iso, counts] of countsByDay.entries()) {
    labels.push(`${iso.slice(8, 10)}/${iso.slice(5, 7)}`);
    dates.push(iso);
    totalValues.push(counts.total);
    presentValues.push(counts.present);
  }
  const sumTotal = totalValues.reduce((a, b) => a + b, 0);
  const sumPresent = presentValues.reduce((a, b) => a + b, 0);
  return {
    labels,
    dates,
    sumTotal,
    sumPresent,
    rate: sumTotal ? Math.round((sumPresent / sumTotal) * 100) : 0,
    series: [
      { name: 'Atendimentos', shortLabel: 'atend.', color: 'emerald', values: totalValues },
      { name: 'Presenças', shortLabel: 'pres.', color: 'gold', values: presentValues },
    ],
  };
}

export function Dashboard() {
  const state = useApi('/dashboard');
  const today = state.data?.today;
  const trendState = useApi(today ? `/attendance?from=${addDays(today, -29)}&to=${today}` : null);
  const [rangeDays, setRangeDays] = useState(30);
  const toast = useToast();

  const trend = useMemo(() => {
    if (!today || !trendState.data) return null;
    return buildTrendSeries(trendState.data.rows, today, rangeDays);
  }, [today, trendState.data, rangeDays]);

  async function mark(id, status) {
    try {
      await api.put(`/appointments/${id}/attendance`, { status });
      toast.success(status === 'presente' ? 'Presença registrada.' : 'Falta registrada.');
      state.reload({ silent: true });
      if (today) trendState.reload({ silent: true });
    } catch (e) { toast.error(e.message); }
  }

  return (
    <Async state={state} rows={6}>
      {(d) => {
        const MAX_DAYS = 3;
        const days = [];
        for (const a of d.pending) {
          const last = days[days.length - 1];
          if (last && last.date === a.date) last.items.push(a);
          else days.push({ date: a.date, label: a.date === d.today ? 'Hoje' : formatDateLong(a.date), items: [a] });
        }
        const pendingDays = days.slice(0, MAX_DAYS);
        const hiddenPending = d.pending.length - pendingDays.reduce((n, g) => n + g.items.length, 0);

        const pctPresent = d.counts.today_appointments
          ? Math.round((d.counts.today_present / d.counts.today_appointments) * 100)
          : 0;
        const pctBlocks = d.counts.today_planned_blocks
          ? Math.round((d.counts.today_done_blocks / d.counts.today_planned_blocks) * 100)
          : 0;
        const remainingPresent = Math.max(0, d.counts.today_appointments - d.counts.today_present);

        return (
          <>
            <PageHeader
              title="Visão geral"
              stamp={{ wd: WEEKDAYS_SHORT[weekdayOf(d.today)], dd: d.today.slice(8, 10) }}
              subtitle={formatDateLong(d.today)}
              actions={(
                <>
                  <Link className="btn btn-secondary" to="/avisos">Ver todos</Link>
                  <Link className="btn btn-primary" to="/atendimento"><Smartphone aria-hidden="true" />Abrir atendimento</Link>
                </>
              )}
            />

            {d.conflicts_open > 0 && (
              <section className="card conflicts-alert" aria-labelledby="h-conflicts">
                <div className="card-head">
                  <h2 id="h-conflicts">{CONFLICT_TEXT.overviewCount(d.conflicts_open)}</h2>
                  <Link className="btn btn-secondary btn-sm" to="/conflitos">Conferir</Link>
                </div>
              </section>
            )}

            <section className="kpi-grid" aria-label="Resumo do dia">
              <article className="kpi-card kpi-card--gold">
                <div className="kpi-top">
                  <span className="kpi-label">Presenças hoje</span>
                  <span className="kpi-badge kpi-badge--gold num">
                    <TrendingUp size={12} aria-hidden="true" />{pctPresent}%
                  </span>
                </div>
                <div className="kpi-value num">
                  {d.counts.today_present}<small>/{d.counts.today_appointments}</small>
                </div>
                <div className="kpi-meter" aria-hidden="true">
                  <span style={{ width: `${pctPresent}%` }} />
                </div>
                <div className="kpi-foot">
                  <strong>Registro em tempo real</strong>
                  <span>{remainingPresent === 0 ? 'Todos os atendimentos confirmados' : `${remainingPresent} restante(s) hoje`}</span>
                </div>
              </article>

              <article className="kpi-card">
                <div className="kpi-top">
                  <span className="kpi-label">Atendimentos</span>
                  <span className="kpi-icon kpi-icon--info" aria-hidden="true"><CalendarClock /></span>
                </div>
                <div className="kpi-value num">{d.counts.today_appointments}</div>
                <div className="kpi-foot">
                  <strong className="num">Em {d.counts.today_slots} horário{d.counts.today_slots === 1 ? '' : 's'}</strong>
                  <span>Limite padrão de {d.capacity} por horário</span>
                </div>
              </article>

              <article className="kpi-card">
                <div className="kpi-top">
                  <span className="kpi-label">Treinos realizados</span>
                  <span className="kpi-icon kpi-icon--success" aria-hidden="true"><Dumbbell /></span>
                </div>
                <div className="kpi-value num">
                  {d.counts.today_done_blocks}<small>/{d.counts.today_planned_blocks}</small>
                </div>
                <div className="kpi-foot">
                  <strong>Blocos concluídos hoje</strong>
                  <span className="num">{pctBlocks}% da programação do dia</span>
                </div>
              </article>

              <article className="kpi-card">
                <div className="kpi-top">
                  <span className="kpi-label">Alunos ativos</span>
                  <span className="kpi-icon kpi-icon--warning" aria-hidden="true"><Users /></span>
                </div>
                <div className="kpi-value num">{d.counts.students}</div>
                <div className="kpi-foot">
                  <strong>Matrículas em vigor</strong>
                  <span>Acompanhamento no estúdio</span>
                </div>
              </article>
            </section>

            <section className="card chart-card" aria-labelledby="h-tendencia">
              <div className="card-head">
                <div>
                  <h2 id="h-tendencia">Frequência recente</h2>
                  <p className="xs muted" style={{ marginTop: 2 }}>
                    Presenças confirmadas vs. atendimentos nos últimos {rangeDays} dias
                  </p>
                </div>
                <div className="row">
                  <div className="chart-legend" aria-hidden="true">
                    <span className="legend-item"><span className="legend-dot legend-dot--gold" />Presenças</span>
                    <span className="legend-item"><span className="legend-dot legend-dot--emerald" />Atendimentos</span>
                  </div>
                  <div className="segmented" role="group" aria-label="Período do gráfico">
                    <button type="button" aria-pressed={rangeDays === 30} onClick={() => setRangeDays(30)}>30 dias</button>
                    <button type="button" aria-pressed={rangeDays === 7} onClick={() => setRangeDays(7)}>7 dias</button>
                  </div>
                </div>
              </div>
              <div className="card-body">
                {trend ? (
                  <>
                    <AreaTrendChart
                      labels={trend.labels}
                      dates={trend.dates}
                      series={trend.series}
                      ariaLabel={`Frequência dos últimos ${rangeDays} dias: ${trend.sumPresent} presenças em ${trend.sumTotal} atendimentos (${trend.rate}%)`}
                    />
                    <div className="row-between small muted" style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
                      <span className="num">{trend.sumPresent} presenças de {trend.sumTotal} atendimentos</span>
                      <span className="tag tag-gold num">{trend.rate}% de aproveitamento</span>
                    </div>
                  </>
                ) : (
                  <div className="skeleton" style={{ height: 180, width: '100%' }} aria-label="Carregando histórico recente" />
                )}
              </div>
            </section>

            <div className="dash-grid">
              <section className="card" aria-labelledby="h-hoje">
                <div className="card-head">
                  <h2 id="h-hoje">Agenda de hoje</h2>
                  <Link to={`/agenda?vista=dia&data=${d.today}`} className="small">Ver dia completo</Link>
                </div>
                {d.slots.length === 0 ? (
                  <EmptyState icon={CalendarCheck} title="Nenhum atendimento hoje">A programação semanal não tem alunos para este dia.</EmptyState>
                ) : (
                  <ul className="nested-list">
                    {d.slots.map((s) => (
                      <li key={s.start_time} className={`timeline-row ${s.past ? 'past' : ''} ${s.start_time === d.next_slot ? 'next' : ''}`}>
                        <span className="time">{s.start_time}</span>
                        <span className="names">{s.students.map((st) => <NameStatus key={st.id} s={st} />)}</span>
                        <span className={`occupancy ${s.occupancy > s.capacity ? 'over' : ''}`}>
                          <Pips used={s.occupancy} capacity={s.capacity} />
                          <span className="num">{s.occupancy}/{s.capacity}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <div className="stack">
                <BirthdaysCard />
                {d.anamnesis_renewals?.length > 0 && (
                  <section className="card" aria-labelledby="h-anamnesis-renewals">
                    <div className="card-head">
                      <h2 id="h-anamnesis-renewals" className="row" style={{ gap: 8 }}>
                        <ClipboardCheck size={18} aria-hidden="true" style={{ color: 'var(--gold-on-dark)' }} />
                        Renovação de anamnese / PAR-Q
                      </h2>
                      <span className="tag tag-warning num">{d.anamnesis_renewals.length}</span>
                    </div>
                    <ul className="nested-list">
                      {d.anamnesis_renewals.map((item) => (
                        <li key={item.student_id} className="nested-row">
                          <span className="initials" aria-hidden="true">{initialsOf(item.student_name)}</span>
                          <div className="grow">
                            <div className="strong">{item.student_name}</div>
                            <div className="xs muted num">Vencimento: {formatDateBR(item.due_date)}</div>
                          </div>
                          {item.status === 'expired' ? (
                            <span className="tag tag-danger">Vencida</span>
                          ) : (
                            <span className="tag tag-warning num">
                              {item.days_remaining === 0
                                ? 'Vence hoje'
                                : `Vence em ${item.days_remaining} dia${item.days_remaining === 1 ? '' : 's'}`}
                            </span>
                          )}
                          <Link className="btn btn-secondary btn-sm" to={`/alunos/${item.student_id}?aba=saude`}>
                            Abrir perfil
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                {d.assessment_reminders?.length > 0 && (
                  <section className="card" aria-labelledby="h-assessment-reminders">
                    <div className="card-head">
                      <h2 id="h-assessment-reminders" className="row" style={{ gap: 8 }}>
                        <Ruler size={18} aria-hidden="true" style={{ color: 'var(--gold-on-dark)' }} />
                        Avaliação física periódica
                      </h2>
                      <span className="tag tag-warning num">{d.assessment_reminders.length}</span>
                    </div>
                    <ul className="nested-list">
                      {d.assessment_reminders.map((item) => (
                        <li key={item.student_id} className="nested-row">
                          <span className="initials" aria-hidden="true">{initialsOf(item.student_name)}</span>
                          <div className="grow">
                            <div className="strong">{item.student_name}</div>
                            <div className="xs muted num">
                              Vencimento: {formatDateBR(item.due_date)}
                              {item.last_date ? ` · Última: ${formatDateBR(item.last_date)}` : ''}
                            </div>
                          </div>
                          {item.status === 'overdue' ? (
                            <span className="tag tag-danger">Atrasada</span>
                          ) : (
                            <span className="tag tag-warning num">
                              {item.days_remaining === 0
                                ? 'Hoje'
                                : `Em ${item.days_remaining} dia${item.days_remaining === 1 ? '' : 's'}`}
                            </span>
                          )}
                          <Link className="btn btn-secondary btn-sm" to={`/alunos/${item.student_id}?aba=evolucao`}>
                            Abrir evolução
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}

                <section className="card" aria-labelledby="h-pend">
                  <div className="card-head"><h2 id="h-pend">Presença a registrar</h2><span className="tag tag-gold num">{d.pending.length}</span></div>
                  {d.pending.length === 0 ? (
                    <p className="card-body muted">Tudo em dia. Nenhum atendimento encerrado sem registro.</p>
                  ) : (
                    <>
                      {pendingDays.map((g) => (
                        <div key={g.date} className="pending-day">
                          <div className="pending-day-head">
                            <span className="eyebrow">{g.label}</span>
                            <span className="xs muted num">{g.items.length} {g.items.length === 1 ? 'registro' : 'registros'}</span>
                          </div>
                          <ul className="nested-list">
                            {g.items.map((a) => (
                              <li key={a.id} className="nested-row">
                                <span className="initials" aria-hidden="true">{initialsOf(a.student_name)}</span>
                                <div className="grow">
                                  <div className="strong">{a.student_name}</div>
                                  <div className="xs muted num">{a.start_time}</div>
                                </div>
                                <button className="btn btn-secondary btn-sm" onClick={() => mark(a.id, 'presente')} aria-label={`Registrar presença de ${a.student_name}`}>
                                  <Check aria-hidden="true" />Presente
                                </button>
                                <button className="btn btn-danger btn-sm" onClick={() => mark(a.id, 'falta')} aria-label={`Registrar falta de ${a.student_name}`}>
                                  <X aria-hidden="true" />Falta
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                      {hiddenPending > 0 && (
                        <Link className="pending-more" to="/frequencia">
                          Ver todos os {d.pending.length} registros
                        </Link>
                      )}
                    </>
                  )}
                </section>

                <section className="card" aria-labelledby="h-faltas">
                  <div className="card-head"><h2 id="h-faltas">Faltas e remarcações recentes</h2><Link to="/frequencia" className="small">Relatório</Link></div>
                  {d.recent.length === 0 ? (
                    <p className="card-body muted">Nenhuma falta ou remarcação nas últimas duas semanas.</p>
                  ) : (
                    <ul className="nested-list">
                      {d.recent.map((a) => (
                        <li key={a.id} className="nested-row">
                          <span className="initials" aria-hidden="true">{initialsOf(a.student_name)}</span>
                          <div className="grow">
                            <div className="strong">{a.student_name}</div>
                            <div className="xs muted num">{formatDateBR(a.date)} · {a.start_time}</div>
                          </div>
                          <RescheduleTag appt={{ ...a, rescheduled_id: a.rescheduled_date ? 1 : null }} short />
                          {a.attendance === 'falta' && <span className="tag tag-danger"><X aria-hidden="true" strokeWidth={3} />Falta</span>}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section aria-label="Atalhos" className="shortcuts">
                  <Link className="btn btn-secondary" to="/alunos/novo"><UserPlus aria-hidden="true" />Novo aluno</Link>
                  <Link className="btn btn-secondary" to="/treinos/novo"><Layers aria-hidden="true" />Novo treino</Link>
                  <Link className="btn btn-secondary" to="/agenda"><CalendarCheck aria-hidden="true" />Agenda</Link>
                </section>
              </div>
            </div>
          </>
        );
      }}
    </Async>
  );
}
