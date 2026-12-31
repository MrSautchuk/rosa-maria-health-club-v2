// Confirmações de Redefinir senha e Excluir. Foco começa em "Voltar" (a ação segura).
// Redefinir devolve a senha nova para o diálogo de senha provisória; excluir avisa o resultado (T-19.12).
// Excluir pede a digitação do nome de usuário (TypeToConfirmDialog, T-19.17).
import { useRef, useState } from 'react';
import { useToast } from '../../components/Toast.jsx';
import { TypeToConfirmDialog } from '../../components/TypeToConfirmDialog.jsx';
import { AdminDialog } from './AdminDialog.jsx';
import { ErrorNotice } from './AdminStatus.jsx';
import { deleteAdminUser, resetAdminUserPassword } from './admin-api.js';
import { MSG, secretOf, serverFailure } from './admin-rules.js';

const NO_SECRET = { message: MSG.noSecret, code: 'ERRO-500' };

function ConfirmFooter({ backRef, onBack, confirmLabel, busyLabel, busy, onConfirm, danger = false }) {
  return (
    <>
      <button ref={backRef} type="button" className="btn btn-secondary admin-action" onClick={onBack}>Voltar</button>
      <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'} admin-action`}
        aria-disabled={busy} onClick={onConfirm}>
        {busy ? busyLabel : confirmLabel}
      </button>
    </>
  );
}

export function ResetPasswordDialog({ user, onClose, onDone }) {
  const backRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      const password = secretOf(await resetAdminUserPassword(user.id));
      if (password) onDone({ name: user.name, password });
      else setFailure(NO_SECRET);
    } catch (error) {
      setFailure(serverFailure(error, 'Não deu para redefinir a senha agora. Tente de novo.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminDialog title={`Redefinir a senha de ${user.name}?`} onClose={onClose} initialFocusRef={backRef}
      footer={<ConfirmFooter backRef={backRef} onBack={onClose} confirmLabel="Redefinir senha" busyLabel="Redefinindo…" busy={busy} onConfirm={confirm} />}>
      <p>A senha atual deixa de valer agora e {user.name} sai de todos os aparelhos. Você vai criar uma senha provisória nova.</p>
      {failure && <ErrorNotice failure={failure} />}
    </AdminDialog>
  );
}

export function DeleteUserDialog({ user, onClose, onDone }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    try {
      const result = await deleteAdminUser(user.id);
      toast.success(result.deleted ? `${user.name} foi excluída.` : `${user.name} tinha histórico, então foi desativada.`);
      onDone();
    } catch (error) {
      setFailure(serverFailure(error, 'Não deu para excluir agora. Tente de novo.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <TypeToConfirmDialog
      title={`Excluir ${user.name}?`}
      consequence="A pessoa perde o acesso agora. Se ela não tiver histórico no sistema, a conta é apagada. Se tiver, ela só é desativada e o histórico fica guardado."
      expected={user.username}
      fieldLabel={`Para confirmar, digite o usuário ${user.username}`}
      confirmLabel="Excluir usuário"
      busy={busy}
      error={failure && <ErrorNotice failure={failure} />}
      onConfirm={confirm}
      onCancel={onClose}
    />
  );
}
