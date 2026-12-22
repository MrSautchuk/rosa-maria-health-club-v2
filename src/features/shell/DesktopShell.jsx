import { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import {
  LayoutGrid, Users, Dumbbell, Layers, CalendarDays, ClipboardCheck, LineChart, Settings,
  Smartphone, Download, WifiOff, Info, Plus, LogOut, ChevronDown, FolderKanban, CalendarRange, BarChart3,
} from 'lucide-react';
import { BrandPill, initialsOf } from '../../components/ui.jsx';
import { BellLink } from '../notifications/BellLink.jsx';
import { SidebarContext } from './sidebar-context.js';
import { useAuth } from '../../lib/auth.jsx';
import { useInstallPrompt, useOnline } from '../../lib/hooks.js';
import { useSettings } from '../../lib/settings.jsx';
import { ADMIN_NAV_GROUP } from '../admin/admin-nav.js';

const ACCORDIONS = [
  {
    id: 'cadastros',
    label: 'Cadastros',
    icon: FolderKanban,
    items: [
      { to: '/alunos', label: 'Alunos', icon: Users },
      { to: '/exercicios', label: 'Exercícios', icon: Dumbbell },
      { to: '/treinos', label: 'Treinos', icon: Layers },
    ],
  },
  {
    id: 'rotina',
    label: 'Rotina',
    icon: CalendarRange,
    items: [
      { to: '/agenda', label: 'Agenda', icon: CalendarDays },
      { to: '/frequencia', label: 'Frequência', icon: ClipboardCheck },
    ],
  },
  {
    id: 'relatorios',
    label: 'Relatórios',
    icon: BarChart3,
    items: [{ to: '/evolucao', label: 'Evolução física', icon: LineChart }],
  },
];

// O grupo Administração só aparece para o superuser (W22); a rota também recusa os outros papéis.
const ALL_GROUPS = [...ACCORDIONS, ADMIN_NAV_GROUP];

function groupForPath(pathname) {
  const match = ALL_GROUPS.find((g) => g.items.some((it) => pathname === it.to || pathname.startsWith(`${it.to}/`)));
  return match?.id ?? null;
}

export function StatusBanners({ compact = false }) {
  const online = useOnline();
  const { demo } = useSettings();
  if (compact) {
    return (
      <>
        {!online && <div className="banner banner-offline" role="status"><WifiOff aria-hidden="true" />Sem conexão — mostrando os últimos dados carregados.</div>}
        {demo && <div className="banner"><Info aria-hidden="true" />Dados demonstrativos (fictícios)</div>}
      </>
    );
  }
  return (
    <>
      {!online && (
        <div className="banner banner-offline" role="status">
          <WifiOff aria-hidden="true" />Sem conexão. Os dados já abertos continuam visíveis; alterações voltam a funcionar quando a conexão retornar.
        </div>
      )}
      {demo && (
        <div className="banner">
          <Info aria-hidden="true" />Dados demonstrativos e fictícios. Para recomeçar a demonstração, use Configurações → Restaurar demonstração.
        </div>
      )}
    </>
  );
}

export function DesktopShell() {
  const { user, logout } = useAuth();
  const { available, install } = useInstallPrompt();
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [openGroup, setOpenGroup] = useState(() => groupForPath(pathname));

  useEffect(() => {
    const match = groupForPath(pathname);
    if (match) setOpenGroup(match);
  }, [pathname]);

  const sidebarCtx = useMemo(() => ({ collapsed, toggle: () => setCollapsed((c) => !c) }), [collapsed]);
  const displayName = user?.name ?? 'Rosa Maria';
  const displayRole = user?.role ?? 'Personal Trainer';
  const activeGroup = groupForPath(pathname);
  const visibleGroups = user?.role_code === 'superuser' ? ALL_GROUPS : ACCORDIONS;

  return (
    <SidebarContext.Provider value={sidebarCtx}>
      <div className={`shell ${collapsed ? 'is-collapsed' : ''}`}>
        <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
        <aside className="sidebar" aria-label="Navegação principal">
          <div className="sidebar-brand"><BrandPill /></div>

          <div className="sidebar-cta">
            <Link to="/atendimento" className="btn btn-primary btn-sm sidebar-cta-main" title="Modo atendimento (celular)">
              <Smartphone aria-hidden="true" /><span>Atendimento</span>
            </Link>
            <Link to="/alunos/novo" className="btn btn-secondary btn-icon sidebar-cta-sub" title="Novo aluno" aria-label="Cadastrar novo aluno">
              <Plus aria-hidden="true" />
            </Link>
          </div>

          <nav className="nav">
            <NavLink to="/" end title="Visão geral">
              <LayoutGrid aria-hidden="true" /><span>Visão geral</span>
            </NavLink>
            <BellLink />

            {visibleGroups.map((group) => {
              const Icon = group.icon;
              const isOpen = openGroup === group.id;
              const isActive = activeGroup === group.id;
              const panelId = `nav-group-${group.id}`;
              return (
                <div key={group.id} className="nav-group">
                  <button
                    type="button"
                    className="nav-trigger"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    data-active={isActive ? 'true' : undefined}
                    onClick={() => setOpenGroup((cur) => (cur === group.id ? null : group.id))}
                  >
                    <Icon aria-hidden="true" />
                    <span>{group.label}</span>
                    <ChevronDown className="nav-chev" aria-hidden="true" />
                  </button>
                  <div id={panelId} className="nav-children" data-open={isOpen ? 'true' : 'false'}>
                    <div className="nav-children-inner">
                      {group.items.map(({ to, label, icon: ItemIcon }) => (
                        <NavLink key={to} to={to} title={label} tabIndex={!isOpen && !collapsed ? -1 : undefined}>
                          <ItemIcon aria-hidden="true" /><span>{label}</span>
                        </NavLink>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}

            <div className="nav-sep" role="separator" />
            <NavLink to="/configuracoes" title="Configurações">
              <Settings aria-hidden="true" /><span>Configurações</span>
            </NavLink>
          </nav>

          <div className="sidebar-foot">
            {available && (
              <button className="btn btn-secondary btn-sm" onClick={install} title="Instalar aplicativo">
                <Download aria-hidden="true" /><span>Instalar aplicativo</span>
              </button>
            )}
            <div className="sidebar-profile" title={`${displayName} — ${displayRole}`}>
              <span className="initials" aria-hidden="true">{initialsOf(displayName)}</span>
              <div className="sidebar-profile-meta">
                <div className="sidebar-profile-name">{displayName}</div>
                <div className="sidebar-profile-role">{displayRole}</div>
              </div>
              <button type="button" className="btn btn-ghost btn-icon btn-sm" onClick={logout} title="Sair da conta" aria-label="Sair da conta">
                <LogOut aria-hidden="true" />
              </button>
            </div>
          </div>
        </aside>

        <div className="main">
          <StatusBanners />
          <main id="conteudo" className="content" tabIndex={-1}>
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarContext.Provider>
  );
}
