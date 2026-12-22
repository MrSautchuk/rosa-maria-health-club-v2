// Usuários (W18): lista com busca e filtros. Cada ação abre o seu diálogo: criar, editar, mais ações,
// senha provisória (mostrada uma vez), redefinir e excluir. Na lista, Editar e Mais ações ficam sempre à vista.
import { useMemo, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { Field, EmptyState, Loading } from '../../components/ui.jsx';
import { useToast } from '../../components/Toast.jsx';
import { useAuth } from '../../lib/auth.jsx';
import { AdminPageHeader } from './AdminLayout.jsx';
import { AdminResultList } from './AdminResultList.jsx';
import { LoadError, UserStateTag } from './AdminStatus.jsx';
import { UserFormDialog } from './UserFormDialog.jsx';
import { TemporarySecretDialog } from './TemporarySecretDialog.jsx';
import { UserActionsDialog } from './UserActionsDialog.jsx';
import { DeleteUserDialog, ResetPasswordDialog } from './UserConfirmDialogs.jsx';
import { useAdminUsers } from './admin-hooks.js';
import { unlockAdminUser } from './admin-api.js';
import { formatLastLogin, roleLabel, ROLE_OPTIONS, STATE_OPTIONS } from './admin-format.js';
import { failureLine, filterUsers, MSG, secretOf, userLockReasons } from './admin-rules.js';

const COLUMNS = ['Nome', 'Usuário', 'Papel', 'Último acesso', 'Estado', 'Ações'];

function ActionButtons({ user, onEdit, onMore }) {
  return (
    <div className="admin-row-actions">
      <button type="button" className="btn btn-secondary admin-action" aria-label={`Editar ${user.name}`}
        onClick={() => onEdit(user)}>Editar</button>
      <button type="button" className="btn btn-secondary admin-action" aria-label={`Mais ações de ${user.name}`}
        onClick={() => onMore(user)}>Mais ações</button>
    </div>
  );
}

function UserRowCells({ user, onEdit, onMore }) {
  return (
    <>
      <td>{user.name}</td>
      <td className="num">{user.username}</td>
      <td>{roleLabel(user.role_code)}</td>
      <td className="num">{formatLastLogin(user.last_login_at)}</td>
      <td><UserStateTag state={user.state} /></td>
      <td><ActionButtons user={user} onEdit={onEdit} onMore={onMore} /></td>
    </>
  );
}

function UserCard({ user, onEdit, onMore }) {
  return (
    <article className="admin-card">
      <h3>{user.name}</h3>
      <dl className="admin-dl">
        <div><dt>Usuário</dt><dd className="num">{user.username}</dd></div>
        <div><dt>Papel</dt><dd>{roleLabel(user.role_code)}</dd></div>
        <div><dt>Último acesso</dt><dd className="num">{formatLastLogin(user.last_login_at)}</dd></div>
        <div><dt>Estado</dt><dd><UserStateTag state={user.state} /></dd></div>
      </dl>
      <ActionButtons user={user} onEdit={onEdit} onMore={onMore} />
    </article>
  );
}

function NewUserButton({ onClick }) {
  return (
    <button type="button" className="btn btn-primary admin-action" onClick={onClick}>
      <UserPlus aria-hidden="true" />Novo usuário
    </button>
  );
}

function FilterSelect({ label, value, onChange, options, allLabel }) {
  return (
    <Field label={label}>
      {(a) => (
        <select {...a} className="select" value={value} onChange={(event) => onChange(event.target.value)}>
          <option value="">{allLabel}</option>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      )}
    </Field>
  );
}

/** Corpo da lista: esqueleto, falha, vazio de verdade, vazio pelo filtro, ou a lista. */
function UsersBody({ state, visible, onCreate, onEdit, onMore }) {
  if (state.loading && !state.users.length) return <Loading rows={4} label="Carregando…" />;
  if (state.error && !state.users.length) {
    return <LoadError error={state.error} onRetry={state.reload} fallback="Não deu para carregar a lista." />;
  }
  if (!state.users.length) {
    return (
      <EmptyState title="Nenhum usuário cadastrado ainda."
        action={<NewUserButton onClick={onCreate} />}>
        Crie um usuário para a pessoa entrar no sistema.
      </EmptyState>
    );
  }
  if (!visible.length) return <p className="admin-footnote">Nenhuma pessoa com esses filtros.</p>;
  return (
    <AdminResultList caption="Usuários cadastrados" columns={COLUMNS} items={visible}
      renderCells={(user) => <UserRowCells user={user} onEdit={onEdit} onMore={onMore} />}
      renderCard={(user) => <UserCard user={user} onEdit={onEdit} onMore={onMore} />} />
  );
}

export function UsersPage() {
  const { user: me } = useAuth();
  const toast = useToast();
  const people = useAdminUsers();
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [dialog, setDialog] = useState(null);
  const visible = useMemo(() => filterUsers(people.users, { query, role, state: status }), [people.users, query, role, status]);

  const close = () => setDialog(null);
  const finish = () => { setDialog(null); people.reload(); };
  const currentUserId = me?.id;
  // A lista só recarrega depois que a senha é fechada: redefinir a própria senha revoga a sessão de quem fez.
  const closeSecret = () => { setDialog(null); people.reload(); };

  function handleCreated(response) {
    const password = secretOf(response);
    if (password) setDialog({ kind: 'secret', name: response.user.name, password });
    else {
      setDialog(null);
      toast.error(`${MSG.noSecret} Cód. de erro ERRO-500`);
    }
  }

  async function unlock(user) {
    setDialog(null);
    try {
      await unlockAdminUser(user.id);
      toast.success(`${user.name} pode entrar de novo.`);
      people.reload();
    } catch (error) {
      toast.error(failureLine(error, 'Não deu para desbloquear agora. Tente de novo.'));
    }
  }

  const openCreate = () => setDialog({ kind: 'create' });
  const openEdit = (user) => setDialog({ kind: 'edit', user });
  const openMore = (user) => setDialog({ kind: 'actions', user });

  return (
    <>
      <AdminPageHeader title="Usuários" actions={<NewUserButton onClick={openCreate} />} />
      <div className="admin-toolbar">
        <Field label="Buscar pessoa">
          {(a) => <input {...a} className="input" type="search" autoComplete="off" value={query} onChange={(e) => setQuery(e.target.value)} />}
        </Field>
        <FilterSelect label="Papel" value={role} onChange={setRole} options={ROLE_OPTIONS} allLabel="Todos os papéis" />
        <FilterSelect label="Estado" value={status} onChange={setStatus} options={STATE_OPTIONS} allLabel="Todos os estados" />
      </div>
      <UsersBody state={people} visible={visible} onCreate={openCreate} onEdit={openEdit} onMore={openMore} />

      {dialog?.kind === 'create' && (
        <UserFormDialog mode="create" users={people.users} currentUserId={currentUserId} onClose={close} onCreated={handleCreated} />
      )}
      {dialog?.kind === 'edit' && (
        <UserFormDialog mode="edit" user={dialog.user} users={people.users} currentUserId={currentUserId} onClose={close} onSaved={finish} />
      )}
      {dialog?.kind === 'secret' && <TemporarySecretDialog name={dialog.name} password={dialog.password} onDone={closeSecret} />}
      {dialog?.kind === 'actions' && (
        <UserActionsDialog user={dialog.user} onClose={close} onUnlock={unlock}
          removeReason={userLockReasons(people.users, dialog.user, currentUserId).remove}
          onReset={(user) => setDialog({ kind: 'reset', user })}
          onDelete={(user) => setDialog({ kind: 'delete', user })} />
      )}
      {dialog?.kind === 'reset' && (
        <ResetPasswordDialog user={dialog.user} onClose={close}
          onDone={(secret) => setDialog({ kind: 'secret', ...secret })} />
      )}
      {dialog?.kind === 'delete' && <DeleteUserDialog user={dialog.user} onClose={close} onDone={finish} />}
    </>
  );
}
