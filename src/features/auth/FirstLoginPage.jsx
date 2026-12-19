// Tela cheia do primeiro acesso: com senha provisória, a Rosa define a senha nova antes de usar o sistema.
// Sem menu. Quando a troca dá certo, atualiza a sessão e o App abre normalmente.
import { Monogram } from '../../components/ui.jsx';
import { useAuth } from '../../lib/auth.jsx';
import { PasswordFields, usePasswordForm } from '../settings/PasswordForm.jsx';

export function FirstLoginPage() {
  const { refresh } = useAuth();
  const form = usePasswordForm(() => refresh());

  return (
    <div className="auth-screen">
      <main className="auth-card" aria-labelledby="first-login-title">
        <header className="auth-head">
          <Monogram size={48} />
          <div>
            <h1 id="first-login-title" className="auth-brand-name">Defina sua nova senha</h1>
            <p className="auth-subtitle">Essa senha foi provisória. Troque por uma sua para continuar.</p>
          </div>
        </header>

        <form className="auth-form" onSubmit={form.save} noValidate>
          <PasswordFields form={form} />
          <button type="submit" className="btn btn-primary btn-block auth-submit" disabled={form.busy}>
            {form.busy ? 'Salvando…' : 'Salvar e entrar'}
          </button>
        </form>
      </main>
    </div>
  );
}
