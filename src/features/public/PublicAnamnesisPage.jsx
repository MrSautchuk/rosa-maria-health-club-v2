import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Dumbbell, Send, ShieldAlert } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useToast } from '../../components/Toast.jsx';
import { AnamnesisFields } from '../../components/AnamnesisFields.jsx';
import { Monogram } from '../../components/ui.jsx';
import { PARQ_QUESTIONS, validatePublicAnamnesisSubmission } from '../../../shared/domain/health.js';
import { formatDateBR } from '../../../shared/domain/time.js';

const EMPTY_PARQ = () => Object.fromEntries(PARQ_QUESTIONS.map((q) => [q.key, false]));

export function PublicAnamnesisPage() {
  const { token } = useParams();
  const toast = useToast();
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const [parq, setParq] = useState(EMPTY_PARQ);
  const [answers, setAnswers] = useState({});
  const [declarationAccepted, setDeclarationAccepted] = useState(false);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setState({ loading: true, data: null, error: null });
    api.get(`/public/anamnesis/${encodeURIComponent(token ?? '')}`)
      .then((data) => {
        if (!cancelled) setState({ loading: false, data, error: null });
      })
      .catch((error) => {
        if (!cancelled) setState({ loading: false, data: null, error });
      });
    return () => { cancelled = true; };
  }, [token]);

  async function submit(e) {
    e.preventDefault();
    if (!state.data?.schema) return;
    const errs = validatePublicAnamnesisSubmission(state.data.schema, {
      answers,
      declaration_accepted: declarationAccepted,
    });
    setErrors(errs);
    if (Object.keys(errs).length) {
      toast.error('Revise os campos obrigatórios destacados antes de enviar.');
      return;
    }
    setBusy(true);
    try {
      const res = await api.post(`/public/anamnesis/${encodeURIComponent(token ?? '')}`, {
        parq: state.data.schema.include_parq ? parq : {},
        answers,
        declaration_accepted: declarationAccepted,
      });
      setSubmitted(res);
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="public-anamnesis-screen">
      <div className="public-anamnesis-wrap">
        <header className="public-brand">
          <Monogram size={44} />
          <div>
            <div className="auth-brand-name">Rosa Maria</div>
            <div className="auth-brand-sub" style={{ justifyContent: 'center' }}>
              <Dumbbell aria-hidden="true" />HEALTH CLUB
            </div>
          </div>
        </header>

        {state.loading ? (
          <div className="card card-pad public-result-card" role="status">
            <span className="spinner" aria-hidden="true" />
            <p className="small muted">Carregando sua ficha de anamnese…</p>
          </div>
        ) : state.error ? (
          <div className="card card-pad public-result-card" role="alert">
            {state.error.code === 'INVITE_USED'
              ? <CheckCircle2 aria-hidden="true" size={32} style={{ color: 'var(--gold-on-dark)' }} />
              : <ShieldAlert aria-hidden="true" size={32} style={{ color: 'var(--warning)' }} />}
            <h1>{state.error.code === 'INVITE_USED' ? 'Anamnese já enviada' : 'Link indisponível'}</h1>
            <p className="muted">{state.error.message}</p>
          </div>
        ) : submitted ? (
          <div className="card card-pad public-result-card" role="status">
            <CheckCircle2 aria-hidden="true" size={36} style={{ color: 'var(--success)' }} />
            <h1>Obrigado, {submitted.first_name}!</h1>
            <p className="muted">
              Suas respostas da anamnese foram salvas diretamente no seu perfil da <strong>Rosa Maria Health Club</strong>. Você já pode fechar esta página.
            </p>
          </div>
        ) : (
          <form className="card card-pad stack-lg" noValidate onSubmit={submit}>
            <div className="stack-sm">
              <span className="eyebrow">Ficha de saúde pré-treino</span>
              <h1 style={{ fontSize: 'var(--fs-xl)' }}>Olá, {state.data.first_name}!</h1>
              <p className="small muted">
                Responda com atenção às perguntas abaixo para que a Rosa Maria monte seus treinos com segurança e foco nos seus objetivos.
              </p>
              <span className="xs muted">
                Link exclusivo válido até {formatDateBR(state.data.expires_at.slice(0, 10))}.
              </span>
            </div>

            {state.data.schema.include_parq && (
              <div className="anamnesis-section-block stack-sm">
                <h2 style={{ fontSize: 'var(--fs-md)' }}>Questionário de Prontidão (PAR-Q)</h2>
                <p className="xs muted">Marque &ldquo;Sim&rdquo; ou &ldquo;Não&rdquo; para cada uma das 7 perguntas de saúde abaixo.</p>
                <div className="parq-list">
                  {PARQ_QUESTIONS.map((q, idx) => {
                    const yes = !!parq[q.key];
                    return (
                      <div key={q.key} className="parq-row">
                        <span className="parq-question">{idx + 1}. {q.label}</span>
                        <div className="segmented" role="group" aria-label={`Pergunta ${idx + 1}`}>
                          <button
                            type="button"
                            aria-pressed={!yes}
                            onClick={() => setParq((p) => ({ ...p, [q.key]: false }))}
                          >
                            Não
                          </button>
                          <button
                            type="button"
                            aria-pressed={yes}
                            onClick={() => setParq((p) => ({ ...p, [q.key]: true }))}
                          >
                            Sim
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <AnamnesisFields
              fields={state.data.schema.fields}
              answers={answers}
              errors={errors}
              disabled={busy}
              onChange={(key, value) => {
                setAnswers((prev) => ({ ...prev, [key]: value }));
                if (errors[`answers.${key}`]) setErrors((e) => ({ ...e, [`answers.${key}`]: undefined }));
              }}
            />

            <div className="stack-sm" style={{ paddingTop: 8, borderTop: '1px solid var(--line)' }}>
              <label className="check" style={{ alignItems: 'flex-start' }}>
                <input
                  type="checkbox"
                  checked={declarationAccepted}
                  disabled={busy}
                  onChange={(e) => {
                    setDeclarationAccepted(e.target.checked);
                    if (errors.declaration_accepted) setErrors((x) => ({ ...x, declaration_accepted: undefined }));
                  }}
                />
                <span className="small">
                  Declaro que as informações preenchidas acima são verdadeiras e me comprometo a comunicar qualquer alteração médica ou desconforto à minha personal trainer.
                </span>
              </label>
              {errors.declaration_accepted && (
                <span className="field-error"><AlertCircle size={14} aria-hidden="true" />{errors.declaration_accepted}</span>
              )}
            </div>

            <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={busy}>
              {busy ? <span className="spinner" aria-hidden="true" /> : <Send aria-hidden="true" />}
              {busy ? 'Enviando anamnese…' : 'Enviar anamnese'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
