import { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import {
  LayoutGrid, Users, Dumbbell, Layers, CalendarDays, ClipboardCheck, LineChart, Settings,
  Smartphone, Download, WifiOff, Info, Plus, LogOut, ChevronDown, FolderKanban, CalendarRange, BarChart3,
  HeartPulse, UserCog, TriangleAlert, ScrollText, ShieldCheck, IdCard,
} from 'lucide-react';
import { BrandPill, initialsOf } from '../../components/ui.jsx';
import { BellLink } from '../notifications/BellLink.jsx';
import { SidebarContext } from './sidebar-context.js';
import { useAuth } from '../../lib/auth.jsx';
import { useInstallPrompt, useOnline } from '../../lib/hooks.js';
import { useSettings } from '../../lib/settings.jsx';
import { menuDoPapel } from '../../../shared/domain/menu-por-papel.js';
import { roleLabel } from '../admin/admin-format.js';

// Ícones do menu. Itens e destinos vêm de shared/domain/menu-por-papel.js (uma lista por papel).
const ICONES_GRUPO = {
  cadastros: FolderKanban,
  rotina: CalendarRange,
  relatorios: BarChart3,
  administracao: ShieldCheck,
};
const ICONES_ITEM = {
  alunos: Users,
  exercicios: Dumbbell,
  treinos: Layers,
  agenda: CalendarDays,
  frequencia: ClipboardCheck,
  evolucao: LineChart,
  'admin-alunos': IdCard,
  'admin-saude': HeartPulse,
  'admin-usuarios': UserCog,
  'admin-erros': TriangleAlert,
  'admin-auditoria': ScrollText,
};

function groupForPath(pathname, grupos) {
  const match = grupos.find((g) => g.itens.some((it) => pathname === it.to || pathname.startsWith(`${it.to}/`)));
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
  const menu = useMemo(() => menuDoPapel(user?.role_code), [user?.role_code]);
  const [openGroup, setOpenGroup] = useState(() => groupForPath(pathname, menu.grupos));

  useEffect(() => {
    const match = groupForPath(pathname, menu.grupos);
    if (match) setOpenGroup(match);
  }, [pathname, menu]);

  const sidebarCtx = useMemo(() => ({ collapsed, toggle: () => setCollapsed((c) => !c) }), [collapsed]);
  const displayName = user?.name ?? 'Rosa Maria';
  // Nome do papel vem de role_code (Personal, Nutricionista, Administrador), não do texto antigo do banco.
  const displayRole = user?.role_code ? roleLabel(user.role_code) : 'Personal';
  const activeGroup = groupForPath(pathname, menu.grupos);
  const temAtendimento = menu.atalhos.some((it) => it.id === 'atendimento');
  const temNovoAluno = menu.atalhos.some((it) => it.id === 'novo-aluno');

  return (
    <SidebarContext.Provider value={sidebarCtx}>
      <div className={`shell ${collapsed ? 'is-collapsed' : ''}`}>
        <a className="skip-link" href="#conteudo">Pular para o conteúdo</a>
        <aside className="sidebar" aria-label="Navegação principal">
          <div className="sidebar-brand"><BrandPill /></div>

          {menu.atalhos.length > 0 && (
            <div className="sidebar-cta">
              {temAtendimento && (
                <Link to="/atendimento" className="btn btn-primary btn-sm sidebar-cta-main" title="Modo atendimento (celular)">
                  <Smartphone aria-hidden="true" /><span>Atendimento</span>
                </Link>
              )}
              {temNovoAluno && (
                <Link to="/alunos/novo" className="btn btn-secondary btn-icon sidebar-cta-sub" title="Novo aluno" aria-label="Cadastrar novo aluno">
                  <Plus aria-hidden="true" />
                </Link>
              )}
            </div>
          )}

          <nav className="nav">
            {menu.topo.map((item) => (item.id === 'avisos' ? (
              <BellLink key={item.id} />
            ) : (
              <NavLink key={item.id} to={item.to} end title={item.label}>
                <LayoutGrid aria-hidden="true" /><span>{item.label}</span>
              </NavLink>
            )))}

            {menu.grupos.map((group) => {
              const Icon = ICONES_GRUPO[group.id];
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
                      {group.itens.map(({ id, to, label }) => {
                        const ItemIcon = ICONES_ITEM[id] ?? Icon;
                        return (
                          <NavLink key={to} to={to} title={label} tabIndex={!isOpen && !collapsed ? -1 : undefined}>
                            <ItemIcon aria-hidden="true" /><span>{label}</span>
                          </NavLink>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}

            {menu.rodape.length > 0 && (
              <>
                <div className="nav-sep" role="separator" />
                {menu.rodape.map((item) => (
                  <NavLink key={item.id} to={item.to} title={item.label}>
                    <Settings aria-hidden="true" /><span>{item.label}</span>
                  </NavLink>
                ))}
              </>
            )}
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
