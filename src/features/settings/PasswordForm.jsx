// Troca de senha (Configurações e primeiro acesso). As duas telas usam as mesmas regras do servidor
// (shared/domain/regra-de-senha.js) e a mesma dica. O servidor confere de novo.
import { useState } from 'react';
import { KeyRound } from 'lucide-react';
import { api } from '../../lib/api.js';
import { useAuth } from '../../lib/auth.jsx';
import { useToast } from '../../components/Toast.jsx';
import { Field } from '../../components/ui.jsx';
import { findPasswordProblem, PASSWORD_HINT } from '../../../shared/domain/regra-de-senha.js';

const EMPTY = { current_password: '', new_password: '', confirm_password: '' };

// Confere os campos no navegador antes de enviar (a mensagem do servidor, se vier, também aparece).
function checkFields(v, username) {
  const errs = {};
  if (!v.current_password) errs.current_password = 'Informe a senha atual.';
  const problem = findPasswordProblem(v.new_password, username);
  if (problem) errs.new_password = problem;
  if (v.confirm_password !== v.new_password) errs.confirm_password = 'As senhas não conferem.';
  return errs;
}

/** Estado e envio do formulário. onSaved roda depois que a senha foi trocada. */
export function usePasswordForm(onSaved) {
  const toast = useToast();
  const { user } = useAuth();
  const [v, setV] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  async function save(e) {
    e.preventDefault();
    const errs = checkFields(v, user?.username);
    setErrors(errs);
    if (Object.keys(errs).length) return;

    setBusy(true);
    try {
      await api.post('/auth/change-password', {
        current_password: v.current_password,
        new_password: v.new_password,
      });
      setV(EMPTY);
      await onSaved();
    } catch (err) {
      setErrors(err.fieldErrors);
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return { v, setV, errors, busy, save };
}

/** Os três campos (senha atual, nova e confirmação). */
export function PasswordFields({ form }) {
  const { v, setV, errors } = form;
  const update = (field) => (e) => setV((s) => ({ ...s, [field]: e.target.value }));
  return (
    <div className="form-grid">
      <Field label="Senha atual" error={errors.current_password}>
        {(a) => (
          <input {...a} className="input" type="password" autoComplete="current-password"
            value={v.current_password} onChange={update('current_password')} />
        )}
      </Field>
      <Field label="Nova senha" error={errors.new_password} hint={PASSWORD_HINT}>
        {(a) => (
          <input {...a} className="input" type="password" autoComplete="new-password"
            value={v.new_password} onChange={update('new_password')} />
        )}
      </Field>
      <Field label="Confirmar nova senha" error={errors.confirm_password}>
        {(a) => (
          <input {...a} className="input" type="password" autoComplete="new-password"
            value={v.confirm_password} onChange={update('confirm_password')} />
        )}
      </Field>
    </div>
  );
}

/** Cartão "Alterar minha senha" das Configurações. */
export function PasswordSettings() {
  const { user } = useAuth();
  const toast = useToast();
  const form = usePasswordForm(() => toast.success('Senha atualizada. Outros aparelhos precisarão entrar novamente.'));

  return (
    <form className="card" onSubmit={form.save} noValidate>
      <div className="card-head">
        <h2>Alterar minha senha</h2>
        <span className="tag tag-outline">Usuário: {user?.username}</span>
      </div>
      <div className="card-body stack">
        <PasswordFields form={form} />
        <div className="form-actions">
          <button className="btn btn-primary" disabled={form.busy}>
            <KeyRound aria-hidden="true" />{form.busy ? 'Salvando…' : 'Atualizar senha'}
          </button>
        </div>
      </div>
    </form>
  );
}
