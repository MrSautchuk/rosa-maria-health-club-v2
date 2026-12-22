// Novo usuário (criar) e Editar (alterar): formulário no próprio diálogo. Esc com dados digitados pergunta antes
// de descartar (T-19.14). Na edição, papel e "Pessoa ativa" travam com o motivo quando a regra exige (T-19.11).
import { useState } from 'react';
import { Field } from '../../components/ui.jsx';
import { useToast } from '../../components/Toast.jsx';
import { AdminDialog } from './AdminDialog.jsx';
import { ErrorNotice } from './AdminStatus.jsx';
import { createAdminUser, updateAdminUser } from './admin-api.js';
import { ROLE_OPTIONS } from './admin-format.js';
import { MSG, serverFailure, userLockReasons, validateUserForm } from './admin-rules.js';

const initialValues = (user) => (user
  ? { name: user.name, username: user.username, role_code: user.role_code, contact: user.contact ?? '', active: user.active }
  : { name: '', username: '', role_code: 'personal', contact: '', active: true });

const isDirty = (values) => Boolean(values.name || values.username || values.contact);

function RoleSelect({ value, onChange, reason }) {
  return (
    <Field label="Papel" hint={reason ?? undefined}>
      {(a) => (
        <select {...a} className="select" value={value} disabled={Boolean(reason)}
          onChange={(event) => onChange(event.target.value)}>
          {ROLE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      )}
    </Field>
  );
}

function ActiveToggle({ checked, onChange, reason }) {
  return (
    <div className="admin-check-block">
      <label className="admin-check">
        <input type="checkbox" checked={checked} disabled={Boolean(reason)} onChange={(e) => onChange(e.target.checked)} />
        <span>Pessoa ativa</span>
      </label>
      <p className="field-hint">{reason ?? 'Desligada, a pessoa não entra no sistema e sai de todos os aparelhos.'}</p>
    </div>
  );
}

function DiscardPrompt() {
  return <p className="admin-discard">Descartar o que você digitou?</p>;
}

/** Falha do servidor: 409 (login repetido) e 422 com campos voltam para o campo; o resto vira aviso. */
function applyFailure(error, setErrors, setFailure) {
  if (error.status === 409) setErrors({ username: MSG.taken });
  else if (error.status === 422 && Object.keys(error.fieldErrors).length) setErrors(error.fieldErrors);
  else setFailure(serverFailure(error, 'Não deu para salvar agora. Tente de novo.'));
}

/** Só os campos que mudaram na edição: campo travado não vai no pedido se ninguém mexeu nele. */
function changedPayload(user, values) {
  const next = { name: values.name.trim(), contact: values.contact.trim(), role_code: values.role_code, active: values.active };
  const current = { name: user.name, contact: user.contact ?? '', role_code: user.role_code, active: user.active };
  return Object.fromEntries(Object.entries(next).filter(([key, value]) => value !== current[key]));
}

export function UserFormDialog({ mode, user, users = [], currentUserId, onClose, onCreated, onSaved }) {
  const isCreate = mode === 'create';
  const toast = useToast();
  const [values, setValues] = useState(() => initialValues(user));
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState(null);
  const [busy, setBusy] = useState(false);
  const [askDiscard, setAskDiscard] = useState(false);
  const locks = isCreate ? { role: null, active: null } : userLockReasons(users, user, currentUserId);

  const set = (key, value) => setValues((current) => ({ ...current, [key]: value }));

  function requestClose() {
    if (isCreate && isDirty(values)) setAskDiscard(true);
    else onClose();
  }

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const found = validateUserForm(values, { isCreate });
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await submit();
    } catch (error) {
      applyFailure(error, setErrors, setFailure);
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (isCreate) {
      const contact = values.contact.trim();
      const created = await createAdminUser({ name: values.name.trim(), username: values.username.trim(), role_code: values.role_code, contact });
      onCreated(created);
      return;
    }
    await updateAdminUser(user.id, changedPayload(user, values));
    toast.success(`Dados de ${values.name.trim()} salvos.`);
    onSaved();
  }

  const title = isCreate ? 'Novo usuário' : `Editar ${user.name}`;
  const footer = askDiscard ? (
    <>
      <button type="button" className="btn btn-secondary admin-action" onClick={onClose}>Descartar</button>
      <button type="button" className="btn btn-primary admin-action" onClick={() => setAskDiscard(false)} autoFocus>Continuar editando</button>
    </>
  ) : (
    <>
      <button type="submit" form="admin-user-form" className="btn btn-primary admin-action" aria-disabled={busy}>
        {busy ? (isCreate ? 'Criando…' : 'Salvando…') : isCreate ? 'Criar usuário' : 'Salvar alterações'}
      </button>
      <button type="button" className="btn btn-secondary admin-action" onClick={requestClose}>Voltar</button>
    </>
  );

  return (
    <AdminDialog title={title} onClose={requestClose} footer={footer}>
      {askDiscard && <DiscardPrompt />}
      {!askDiscard && (
        <form id="admin-user-form" className="stack" noValidate onSubmit={save}>
          {failure && <ErrorNotice failure={failure} />}
          <Field label="Nome" error={errors.name}>
            {(a) => <input {...a} className="input" type="text" value={values.name} onChange={(e) => set('name', e.target.value)} />}
          </Field>
          {isCreate ? (
            <Field label="Usuário" error={errors.username} hint="Pelo menos 3 caracteres: letras, números, ponto, traço ou sublinhado. Ex.: maria.silva">
              {(a) => (
                <input {...a} className="input num" type="text" autoComplete="off" autoCapitalize="none" spellCheck={false}
                  value={values.username} onChange={(e) => set('username', e.target.value)} />
              )}
            </Field>
          ) : (
            <div className="field"><span className="field-label">Usuário</span><span className="num">{user.username}</span></div>
          )}
          <RoleSelect value={values.role_code} onChange={(value) => set('role_code', value)} reason={locks.role} />
          <Field label="Contato" optional error={errors.contact} hint="Telefone ou e-mail, para você localizar a pessoa.">
            {(a) => <input {...a} className="input" type="text" value={values.contact} onChange={(e) => set('contact', e.target.value)} />}
          </Field>
          {!isCreate && <ActiveToggle checked={values.active} onChange={(value) => set('active', value)} reason={locks.active} />}
        </form>
      )}
    </AdminDialog>
  );
}
