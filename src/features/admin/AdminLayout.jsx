// Casca do painel: abas de navegação no celular, título da aba no navegador e moldura própria
// quando o painel roda sem a barra lateral (celular). Cabeçalho de cada tela também fica aqui.
import { useEffect } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { LogOut, ShieldCheck } from 'lucide-react';
import { Brand } from '../../components/ui.jsx';
import { useAuth } from '../../lib/auth.jsx';
import { ADMIN_PAGES } from './admin-nav.js';

export function AdminPageHeader({ title, subtitle, actions }) {
  return (
    <header className="admin-head">
      <div className="admin-head-text">
        <p className="eyebrow">Administração</p>
        <h1>{title}</h1>
        {subtitle && <p className="admin-sub">{subtitle}</p>}
      </div>
      {actions && <div className="admin-head-actions">{actions}</div>}
    </header>
  );
}

function AdminTabs() {
  return (
    <nav className="admin-tabs" aria-label="Áreas da administração">
      {ADMIN_PAGES.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} className="admin-tab">
          <Icon aria-hidden="true" /><span>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}

/**
 * plain = página "não encontrada" para quem não é superuser: sem nota, abas nem título do painel,
 * porque a Rosa e a nutricionista não devem saber que a área existe.
 */
export function AdminLayout({ standalone = false, plain = false, children }) {
  const { pathname } = useLocation();
  const { logout } = useAuth();
  const current = ADMIN_PAGES.find((page) => pathname.startsWith(page.to));

  useEffect(() => {
    if (plain) return;
    document.title = current ? `Administração · ${current.label}` : 'Administração';
  }, [current, plain]);

  const content = (
    <>
      {!plain && <p className="admin-note"><ShieldCheck aria-hidden="true" />Só o administrador do sistema vê esta área.</p>}
      {!plain && <AdminTabs />}
      {!plain && <p className="admin-config-link"><NavLink className="admin-action" to="/admin/configuracoes">Configurações do sistema</NavLink></p>}
      <div className="admin-page">{children}</div>
    </>
  );
  if (!standalone) return <section className="admin-root" lang="pt-BR">{content}</section>;
  return (
    <div className="m-app admin-standalone" lang="pt-BR">
      <header className="m-head">
        <Brand to="/admin" />
        <button type="button" className="btn btn-ghost admin-icon-action" onClick={logout} aria-label="Sair da conta" title="Sair da conta">
          <LogOut aria-hidden="true" />
        </button>
      </header>
      <main className="m-body admin-m-body">{content}</main>
    </div>
  );
}
