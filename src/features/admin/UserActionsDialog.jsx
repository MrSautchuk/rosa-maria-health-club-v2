// Mais ações de uma pessoa: Desbloquear (só se bloqueada), Redefinir senha e, separada por régua, Excluir.
// Excluir fica longe das ações comuns (Fitts) e, quando não pode, mostra o motivo (T-19.11c e b).
import { KeyRound, Trash2, Unlock } from 'lucide-react';
import { AdminDialog } from './AdminDialog.jsx';

export function UserActionsDialog({ user, removeReason, onUnlock, onReset, onDelete, onClose }) {
  return (
    <AdminDialog title="Mais ações" onClose={onClose}
      footer={<button type="button" className="btn btn-secondary admin-action" onClick={onClose}>Voltar</button>}>
      <div className="admin-action-list">
        {user.state === 'bloqueado' && (
          <button type="button" className="btn btn-secondary admin-action" aria-label={`Desbloquear ${user.name}`}
            onClick={() => onUnlock(user)}>
            <Unlock aria-hidden="true" />Desbloquear
          </button>
        )}
        <button type="button" className="btn btn-secondary admin-action" aria-label={`Redefinir senha de ${user.name}`}
          onClick={() => onReset(user)}>
          <KeyRound aria-hidden="true" />Redefinir senha
        </button>
        <hr className="admin-rule" />
        <button type="button" className="btn btn-danger admin-action" aria-label={`Excluir ${user.name}`}
          aria-disabled={Boolean(removeReason)} onClick={() => { if (!removeReason) onDelete(user); }}>
          <Trash2 aria-hidden="true" />Excluir
        </button>
        {removeReason && <p className="admin-reason">{removeReason}</p>}
      </div>
    </AdminDialog>
  );
}
