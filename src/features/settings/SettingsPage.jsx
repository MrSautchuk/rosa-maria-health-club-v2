import { useEffect, useState } from 'react';
import { Download, RotateCcw, Smartphone, Monitor } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useApi, useInstallPrompt } from '../../lib/hooks.js';
import { useSettings } from '../../lib/settings.jsx';
import { useToast } from '../../components/Toast.jsx';
import { PageHeader, Field, ConfirmDialog } from '../../components/ui.jsx';
import { NewMeasurementType } from '../evolution/AssessmentForm.jsx';
import { AnamnesisSettings } from './AnamnesisSettings.jsx';
import { PasswordSettings } from './PasswordForm.jsx';
import { DevicesSettings } from './DevicesSettings.jsx';
import { validateCapacity } from '../../../shared/domain/validation.js';

function RoutineSettings() {
  const settings = useSettings();
  const toast = useToast();
  const [v, setV] = useState({
    capacity: settings.capacity,
    default_duration: settings.defaultDuration,
    anamnesis_validity_months: String(settings.anamnesisValidityMonths ?? 6),
    assessment_interval_days: String(settings.assessmentIntervalDays ?? 60),
  });
  const [errors, setErrors] = useState({});
  useEffect(() => setV({
    capacity: settings.capacity,
    default_duration: settings.defaultDuration,
    anamnesis_validity_months: String(settings.anamnesisValidityMonths ?? 6),
    assessment_interval_days: String(settings.assessmentIntervalDays ?? 60),
  }), [settings.capacity, settings.defaultDuration, settings.anamnesisValidityMonths, settings.assessmentIntervalDays]);
  async function save(e) {
    e.preventDefault();
    const errs = validateCapacity(v.capacity);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    try {
      await api.put('/settings', {
        capacity: Number(v.capacity),
        default_duration: Number(v.default_duration),
        anamnesis_validity_months: Number(v.anamnesis_validity_months),
        assessment_interval_days: Number(v.assessment_interval_days),
      });
      settings.reload({ silent: true });
      toast.success('Configurações salvas.');
    } catch (err) { setErrors(err.fieldErrors); toast.error(err.message); }
  }
  return (
    <form className="card" onSubmit={save} noValidate>
      <div className="card-head"><h2>Rotina do estúdio</h2></div>
      <div className="card-body stack">
        <div className="form-grid">
          <Field label="Limite de alunos por horário" error={errors.capacity} hint="Ao passar desse número, o sistema avisa e pede confirmação.">
            {(a) => <input className="input num" type="number" min={1} max={30} {...a} value={v.capacity} onChange={(e) => setV((s) => ({ ...s, capacity: e.target.value }))} />}
          </Field>
          <Field label="Duração padrão do atendimento (min)" error={errors.default_duration}>
            {(a) => <input className="input num" type="number" min={10} max={240} step={5} {...a} value={v.default_duration} onChange={(e) => setV((s) => ({ ...s, default_duration: e.target.value }))} />}
          </Field>
          <Field
            label="Validade padrão da anamnese / PAR-Q"
            error={errors.anamnesis_validity_months}
            hint="Gera lembrete na Visão geral ao vencer ou faltar 15 dias. Pode personalizar por aluno."
          >
            {(a) => (
              <select
                {...a}
                className="select"
                value={v.anamnesis_validity_months}
                onChange={(e) => setV((s) => ({ ...s, anamnesis_validity_months: e.target.value }))}
              >
                <option value="0">Sem renovação automática</option>
                <option value="3">3 meses</option>
                <option value="6">6 meses (padrão)</option>
                <option value="12">12 meses</option>
                <option value="18">18 meses</option>
                <option value="24">24 meses</option>
              </select>
            )}
          </Field>
          <Field
            label="Periodicidade padrão da avaliação física"
            error={errors.assessment_interval_days}
            hint="Gera lembrete na Visão geral ao vencer ou faltar 7 dias. Pode personalizar por aluno."
          >
            {(a) => (
              <select
                {...a}
                className="select"
                value={v.assessment_interval_days}
                onChange={(e) => setV((s) => ({ ...s, assessment_interval_days: e.target.value }))}
              >
                <option value="0">Sem lembrete automático</option>
                <option value="30">30 dias</option>
                <option value="45">45 dias</option>
                <option value="60">60 dias (padrão)</option>
                <option value="90">90 dias</option>
                <option value="120">120 dias</option>
                <option value="180">180 dias</option>
              </select>
            )}
          </Field>
        </div>
        <div className="form-actions"><button className="btn btn-primary">Salvar configurações</button></div>
      </div>
    </form>
  );
}

function MeasurementTypes() {
  const types = useApi('/measurement-types?all=1');
  const toast = useToast();
  async function toggle(t) {
    try {
      await api.put(`/measurement-types/${t.id}`, { active: !t.active });
      types.reload({ silent: true });
      toast.success(t.active ? `"${t.name}" não aparece mais em novas avaliações.` : `"${t.name}" reativada.`);
    } catch (e) { toast.error(e.message); }
  }
  return (
    <section className="card">
      <div className="card-head"><h2>Medidas das avaliações</h2></div>
      <ul className="list">
        {(types.data ?? []).map((t) => (
          <li key={t.id} className="list-row">
            <span className="grow"><span className="strong">{t.name}</span> <span className="muted">({t.unit})</span></span>
            {!t.active && <span className="tag">Desativada</span>}
            <button className="btn btn-ghost btn-sm" onClick={() => toggle(t)}>{t.active ? 'Desativar' : 'Reativar'}</button>
          </li>
        ))}
      </ul>
      <div className="card-body" style={{ borderTop: '1px solid var(--line)' }}>
        <NewMeasurementType onCreated={() => types.reload({ silent: true })} />
        <p className="field-hint" style={{ marginTop: 8 }}>Medidas desativadas mantêm os valores já registrados no histórico.</p>
      </div>
    </section>
  );
}

function InstallHelp() {
  const { available, install, standalone } = useInstallPrompt();
  const atendimentoUrl = `${window.location.origin}/atendimento`;
  return (
    <section className="card">
      <div className="card-head"><h2>Instalar o aplicativo</h2></div>
      <div className="card-body stack">
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <Monitor aria-hidden="true" size={20} />
          <div className="grow stack-sm">
            <strong>No computador</strong>
            {standalone ? <span className="muted">Você já está usando o aplicativo instalado.</span> : (
              <span className="muted">Instale pelo navegador (ícone de instalação na barra de endereços do Chrome/Edge) para abrir em janela própria.</span>
            )}
            {available && <div><button className="btn btn-primary" onClick={install}><Download aria-hidden="true" />Instalar agora</button></div>}
          </div>
        </div>
        <hr className="divider" />
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <Smartphone aria-hidden="true" size={20} />
          <div className="grow stack-sm">
            <strong>No celular</strong>
            <div>
              <a className="btn btn-secondary" href="/rosa-maria-mobile.apk" download="rosa-maria-mobile.apk">
                <Download aria-hidden="true" />Baixar app Android (APK)
              </a>
            </div>
            <span className="small muted">
              No Android, baixe o APK acima para abrir a tela de atendimento direto no celular.
            </span>
            <span className="small muted">
              No iPhone, abra <strong className="num">{atendimentoUrl}</strong> no Safari → Compartilhar → <em>Adicionar à Tela de Início</em>.
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

function DemoReset() {
  const [open, setOpen] = useState(null); // 'reset' | 'clear'
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  async function run() {
    setBusy(true);
    try {
      await api.post(open === 'reset' ? '/demo/reset' : '/demo/clear');
      toast.success(open === 'reset' ? 'Demonstração restaurada.' : 'Dados apagados. Sistema pronto para uso real.');
      setOpen(null);
      setTimeout(() => window.location.assign('/'), 400);
    } catch (e) { toast.error(e.message); } finally { setBusy(false); }
  }
  return (
    <section className="card">
      <div className="card-head"><h2>Dados</h2></div>
      <div className="card-body stack">
        <div className="row-between">
          <p className="muted grow">Restaurar a demonstração apaga os dados atuais e recarrega alunos, treinos, agenda e avaliações fictícios, com datas ajustadas para hoje.</p>
          <button className="btn btn-danger" onClick={() => setOpen('reset')}><RotateCcw aria-hidden="true" />Restaurar demonstração</button>
        </div>
        <div className="row-between">
          <p className="muted grow">Começar do zero apaga tudo (inclusive a demonstração) para cadastrar os alunos reais.</p>
          <button className="btn btn-danger" onClick={() => setOpen('clear')}>Apagar tudo e começar do zero</button>
        </div>
      </div>
      <ConfirmDialog open={!!open} danger busy={busy}
        title={open === 'reset' ? 'Restaurar a demonstração?' : 'Apagar todos os dados?'}
        confirmLabel={open === 'reset' ? 'Apagar tudo e restaurar' : 'Apagar todos os dados'}
        message={<>
          <p>{open === 'reset' ? 'Todos os dados atuais serão substituídos pelos dados fictícios de demonstração.' : 'Alunos, exercícios, treinos, agenda, frequência e avaliações serão apagados.'}</p>
          <p className="strong">Esta ação não pode ser desfeita.</p>
        </>}
        onCancel={() => setOpen(null)} onConfirm={run} />
    </section>
  );
}

export function SettingsPage() {
  return (
    <>
      <PageHeader title="Configurações" eyebrow="Ajustes do sistema" />
      <div className="stack-lg" style={{ maxWidth: 820 }}>
        <RoutineSettings />
        <AnamnesisSettings />
        <PasswordSettings />
        <DevicesSettings />
        <MeasurementTypes />
        <InstallHelp />
        <DemoReset />
      </div>
    </>
  );
}
