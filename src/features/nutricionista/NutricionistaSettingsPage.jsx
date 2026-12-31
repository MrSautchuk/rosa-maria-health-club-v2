// Configurações da nutricionista (/nutricionista/configuracoes; decisão do Allan, 22/12/2026): cinco abas.
// Minha senha, Meu perfil, Balança InBody (só o mapeamento das colunas; a importação não existe ainda),
// Modelo do laudo (texto simples) e Avisos. Cada seção grava em PUT /nutritionist/settings/:section.
// standalone = celular (moldura própria, sem barra lateral). A nutricionista ainda não tem portal: esta rota só funciona por enquanto.
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../lib/api.js';
import { useApi } from '../../lib/hooks.js';
import { useToast } from '../../components/Toast.jsx';
import { Brand, Field, PageHeader } from '../../components/ui.jsx';
import { TabBar, TabPanel } from '../../components/TabBar.jsx';
import { PasswordSettings } from '../settings/PasswordForm.jsx';

const PREFIX = 'nutri-config';
const TABS = [
  { id: 'senha', label: 'Minha senha' },
  { id: 'perfil', label: 'Meu perfil' },
  { id: 'balanca', label: 'Balança InBody' },
  { id: 'laudo', label: 'Modelo do laudo' },
  { id: 'avisos', label: 'Avisos' },
];

// Campos do exame e o rótulo da tela. O cabeçalho de cada coluna é digitado pela nutricionista;
// a lista de campos é provisória até conferir com a planilha real (ver docs/design/textos-da-interface.md).
const INBODY_LABELS = [
  ['test_date', 'Data e hora do exame'],
  ['weight', 'Peso'],
  ['skeletal_muscle_mass', 'Massa muscular esquelética'],
  ['body_fat_mass', 'Massa de gordura'],
  ['body_fat_percent', 'Percentual de gordura'],
  ['bmi', 'IMC'],
  ['visceral_fat_level', 'Gordura visceral (nível)'],
  ['basal_metabolic_rate', 'Taxa metabólica basal'],
];

const NOTICE_LABELS = [
  ['assessment_due', 'Avaliação física vencendo'],
  ['anamnesis_due', 'Anamnese vencendo'],
  ['new_inbody_exam', 'Nova leitura da balança para importar'],
];

export function NutricionistaSettingsPage({ standalone = false }) {
  const [params, setParams] = useSearchParams();
  const asked = params.get('aba');
  const tab = TABS.some((t) => t.id === asked) ? asked : 'senha';
  const choose = (id) => setParams({ aba: id }, { replace: true });
  const settings = useApi('/nutritionist/settings');
  const reload = () => settings.reload({ silent: true });

  const body = (
    <>
      <TabBar idPrefix={PREFIX} label="Seções das configurações" tabs={TABS} value={tab} onChange={choose} />
      <TabPanel idPrefix={PREFIX} id="senha" hidden={tab !== 'senha'}><PasswordSettings /></TabPanel>
      <TabPanel idPrefix={PREFIX} id="perfil" hidden={tab !== 'perfil'}>
        <Section data={settings} pick={(d) => d.profile} what="o perfil" retry={() => settings.reload()}>
          {(s) => <ProfileForm key={JSON.stringify(s)} initial={s} onSaved={reload} />}
        </Section>
      </TabPanel>
      <TabPanel idPrefix={PREFIX} id="balanca" hidden={tab !== 'balanca'}>
        <Section data={settings} pick={(d) => d.inbody.columns} what="a balança" retry={() => settings.reload()}>
          {(s) => <InbodyForm key={JSON.stringify(s)} initial={s} onSaved={reload} />}
        </Section>
      </TabPanel>
      <TabPanel idPrefix={PREFIX} id="laudo" hidden={tab !== 'laudo'}>
        <Section data={settings} pick={(d) => d.report} what="o modelo do laudo" retry={() => settings.reload()}>
          {(s) => <ReportForm key={JSON.stringify(s)} initial={s} onSaved={reload} />}
        </Section>
      </TabPanel>
      <TabPanel idPrefix={PREFIX} id="avisos" hidden={tab !== 'avisos'}>
        <Section data={settings} pick={(d) => d.notices} what="os avisos" retry={() => settings.reload()}>
          {(s) => <NoticesForm key={JSON.stringify(s)} initial={s} onSaved={reload} />}
        </Section>
      </TabPanel>
    </>
  );

  if (standalone) {
    return (
      <div className="m-app admin-standalone" lang="pt-BR">
        <header className="m-head"><Brand to="/atendimento" /></header>
        <main className="m-body">
          <h1 className="nutri-title">Configurações</h1>
          {body}
        </main>
      </div>
    );
  }
  return (
    <>
      <PageHeader title="Configurações" subtitle="Seu perfil, a balança, o laudo e os avisos." />
      {body}
    </>
  );
}

/** Estados da seção: carregando, falha com "tentar de novo" ou o formulário. */
function Section({ data, pick, what, retry, children }) {
  if (data.error) {
    return (
      <div className="stack" role="alert">
        <p className="field-error">Não deu para carregar {what}.</p>
        <div className="form-actions"><button type="button" className="btn btn-secondary" style={{ minHeight: 44 }} onClick={retry}>Tentar de novo</button></div>
      </div>
    );
  }
  if (!data.data) return <p className="muted" role="status">Carregando…</p>;
  return children(pick(data.data));
}

/** Grava uma seção e devolve a mensagem certa (campos destacados ou aviso geral). */
function useSectionSave(section, onSaved, successText) {
  const toast = useToast();
  const [errors, setErrors] = useState({});
  async function save(body) {
    try {
      await api.put(`/nutritionist/settings/${section}`, body);
      setErrors({});
      toast.success(successText);
      onSaved();
    } catch (err) {
      setErrors(err.fieldErrors ?? {});
      toast.error(err.message);
    }
  }
  return { save, errors };
}

const BUTTON = 'btn btn-primary';
const ACTION = { minHeight: 44 };

function ProfileForm({ initial, onSaved }) {
  const [v, setV] = useState(initial);
  const { save, errors } = useSectionSave('profile', onSaved, 'Perfil salvo.');
  const set = (key) => (e) => setV((s) => ({ ...s, [key]: e.target.value }));
  return (
    <form className="card" noValidate onSubmit={(e) => { e.preventDefault(); save(v); }}>
      <div className="card-head"><h2>Meu perfil</h2></div>
      <div className="card-body stack">
        <Field label="Nome" error={errors.name} hint="Aparece no laudo.">
          {(a) => <input {...a} className="input" autoComplete="name" value={v.name} onChange={set('name')} maxLength={120} />}
        </Field>
        <Field label="Contato" error={errors.contact} optional hint="Telefone ou e-mail para o laudo.">
          {(a) => <input {...a} className="input" value={v.contact} onChange={set('contact')} maxLength={120} />}
        </Field>
        <Field label="Registro profissional" error={errors.registration} optional hint="Por exemplo: CRN 12345. Sai no laudo.">
          {(a) => <input {...a} className="input" value={v.registration} onChange={set('registration')} maxLength={60} />}
        </Field>
        <div className="form-actions"><button className={BUTTON} style={ACTION}>Salvar perfil</button></div>
      </div>
    </form>
  );
}

function InbodyForm({ initial, onSaved }) {
  const [v, setV] = useState(initial);
  const { save, errors } = useSectionSave('inbody', onSaved, 'Mapeamento da balança salvo.');
  return (
    <form className="card" noValidate onSubmit={(e) => { e.preventDefault(); save({ columns: v }); }}>
      <div className="card-head"><h2>Balança InBody: colunas da planilha</h2></div>
      <div className="card-body stack">
        <p className="muted">Digite o cabeçalho de cada coluna como aparece na planilha da balança. Isso só guarda o mapeamento; a importação ainda não está ligada.</p>
        {errors.columns && <p className="field-error" role="alert">{errors.columns}</p>}
        <div className="form-grid">
          {INBODY_LABELS.map(([key, label]) => (
            <Field key={key} label={label}>
              {(a) => <input {...a} className="input" value={v[key] ?? ''} maxLength={80} onChange={(e) => setV((s) => ({ ...s, [key]: e.target.value }))} />}
            </Field>
          ))}
        </div>
        <div className="form-actions"><button className={BUTTON} style={ACTION}>Salvar colunas</button></div>
      </div>
    </form>
  );
}

function ReportForm({ initial, onSaved }) {
  const [v, setV] = useState(initial);
  const { save, errors } = useSectionSave('report', onSaved, 'Modelo do laudo salvo.');
  return (
    <form className="card" noValidate onSubmit={(e) => { e.preventDefault(); save(v); }}>
      <div className="card-head"><h2>Modelo do laudo</h2></div>
      <div className="card-body stack">
        <p className="muted">Texto simples, sem formatação. Não use os sinais de menor e maior.</p>
        <Field label="Cabeçalho" error={errors.header} optional>
          {(a) => <textarea {...a} className="input" rows={3} maxLength={1000} value={v.header} onChange={(e) => setV((s) => ({ ...s, header: e.target.value }))} />}
        </Field>
        <Field label="Assinatura" error={errors.signature} optional>
          {(a) => <textarea {...a} className="input" rows={2} maxLength={500} value={v.signature} onChange={(e) => setV((s) => ({ ...s, signature: e.target.value }))} />}
        </Field>
        <div className="form-actions"><button className={BUTTON} style={ACTION}>Salvar modelo</button></div>
      </div>
    </form>
  );
}

function NoticesForm({ initial, onSaved }) {
  const [v, setV] = useState(initial);
  const { save, errors } = useSectionSave('notices', onSaved, 'Avisos salvos.');
  return (
    <form className="card" noValidate onSubmit={(e) => { e.preventDefault(); save(v); }}>
      <div className="card-head"><h2>Avisos que quero receber</h2></div>
      <div className="card-body stack">
        {NOTICE_LABELS.map(([key, label]) => (
          <label key={key} className="row" style={{ minHeight: 44, alignItems: 'center', gap: 12 }}>
            <input type="checkbox" checked={!!v[key]} onChange={(e) => setV((s) => ({ ...s, [key]: e.target.checked }))} style={{ width: 22, height: 22 }} />
            <span>{label}</span>
          </label>
        ))}
        {Object.keys(errors).length > 0 && <p role="alert" className="field-error">Confira as opções e tente de novo.</p>}
        <div className="form-actions"><button className={BUTTON} style={ACTION}>Salvar avisos</button></div>
      </div>
    </form>
  );
}
