import { Navigate, Route, Routes, Link, useLocation } from 'react-router-dom';
import { MonitorSmartphone } from 'lucide-react';
import { ToastProvider, useToast } from './components/Toast.jsx';
import { revokedMessage } from './lib/local-copy.js';
import { AuthProvider, useAuth } from './lib/auth.jsx';
import { SettingsProvider } from './lib/settings.jsx';
import { useMediaQuery } from './lib/hooks.js';
import { CONSULTA_MODO_CELULAR } from './lib/modo-de-tela.js';
import { deveMoverFocoNaTroca } from './lib/foco-na-troca.js';
import { useEffect, useRef } from 'react';
import { createSyncLoop } from './lib/sync-loop.js';
import { detectPlatform, ensureDevice, isRevokedMarked } from './lib/device-token.js';
import { api } from './lib/api.js';
import { DesktopShell } from './features/shell/DesktopShell.jsx';
import { Dashboard } from './features/dashboard/Dashboard.jsx';
import { StudentsList } from './features/students/StudentsList.jsx';
import { StudentNew } from './features/students/StudentForm.jsx';
import { StudentDetail } from './features/students/StudentDetail.jsx';
import { ExercisesList } from './features/exercises/ExercisesList.jsx';
import { ExerciseEditor } from './features/exercises/ExerciseEditor.jsx';
import { BlocksList } from './features/blocks/BlocksList.jsx';
import { BlockEditor } from './features/blocks/BlockEditor.jsx';
import { AgendaPage } from './features/agenda/AgendaPage.jsx';
import { AttendancePage } from './features/attendance/AttendancePage.jsx';
import { EvolutionPage } from './features/evolution/EvolutionPage.jsx';
import { SettingsPage } from './features/settings/SettingsPage.jsx';
import { NotificationsPage } from './features/notifications/NotificationsPage.jsx';
import { ReschedulePage } from './features/reschedule/ReschedulePage.jsx';
import { ConflictsPage } from './features/conflicts/ConflictsPage.jsx';
import { Atendimento } from './features/mobile/Atendimento.jsx';
import { LoginPage } from './features/auth/LoginPage.jsx';
import { FirstLoginPage } from './features/auth/FirstLoginPage.jsx';
import { PublicAnamnesisPage } from './features/public/PublicAnamnesisPage.jsx';
import { PoliticaPrivacidadePage } from './features/public/PoliticaPrivacidadePage.jsx';
import { AppLockGate } from './features/lock/AppLockGate.jsx';
import { IdleLockGate } from './features/lock/IdleLockGate.jsx';
import { AdminRoutes } from './features/admin/AdminRoutes.jsx';
import { NutricionistaSettingsPage } from './features/nutricionista/NutricionistaSettingsPage.jsx';
import { PortalEmPreparacao } from './features/nutricionista/PortalEmPreparacao.jsx';
import { AlunosPage } from './features/nutricionista/AlunosPage.jsx';
import { FichaSaudePage } from './features/nutricionista/FichaSaudePage.jsx';
import { AdminAtalho } from './features/admin/AdminAtalho.jsx';
import { EmptyState, Brand, Monogram } from './components/ui.jsx';
import { armazenamentoLocal } from './lib/armazenamento-local.js';
import { telaInicialDoPapel, TELA_PORTAL_EM_PREPARACAO } from '../shared/domain/tela-inicial-por-papel.js';

/** Central de avisos no celular (mesma tela, largura de celular). */
function MobileNotifications() {
  return (
    <div className="m-app">
      <header className="m-head"><Brand to="/atendimento" /><AdminAtalho /></header>
      <main className="m-body"><NotificationsPage /></main>
    </div>
  );
}

/** No celular só existe a experiência de consulta; o resto fica no computador. */
function MobileOnlyNotice() {
  return (
    <div className="m-app">
      <header className="m-head"><Brand to="/atendimento" /><AdminAtalho /></header>
      <main className="m-body">
        <EmptyState icon={MonitorSmartphone} title="Esta área é usada no computador"
          action={<Link className="btn btn-primary btn-lg" to="/atendimento">Ir para o atendimento</Link>}>
          Cadastros, treinos e relatórios ficam na versão para computador. No celular você consulta os horários e registra o atendimento.
        </EmptyState>
      </main>
    </div>
  );
}

/** Celular (card #77): registra o aparelho se ainda não tem token e roda o laço de sincronização. */
function MobileSync() {
  const toast = useToast();
  useEffect(() => {
    const platform = detectPlatform(globalThis.navigator?.userAgent);
    if (!platform) return undefined;
    const storage = armazenamentoLocal();
    const loop = createSyncLoop({ onRevoked: ({ discarded, code }) => toast.error(revokedMessage({ discarded, code })) });
    if (isRevokedMarked(storage)) { loop.start(); return () => loop.stop(); }
    ensureDevice({ storage, post: (url, body) => api.post(url, body), platform })
      .then(() => loop.kick())
      .catch(() => {});
    loop.start();
    return () => loop.stop();
  }, [toast]);
  return null;
}

/** Ao trocar de tela, leva o foco para o conteúdo principal (card #129). */
function FocoNaTroca() {
  const { pathname } = useLocation();
  const anterior = useRef(pathname);
  useEffect(() => {
    if (!deveMoverFocoNaTroca(anterior.current, pathname)) return;
    anterior.current = pathname;
    document.getElementById('conteudo')?.focus({ preventScroll: true });
  }, [pathname]);
  return null;
}

function AuthenticatedApp() {
  const isMobile = useMediaQuery(CONSULTA_MODO_CELULAR);
  const { user } = useAuth();
  // Só o superuser tem as rotas do painel; para os outros, a rota cai no "não encontrada" de sempre.
  // O superuser não usa os itens da Rosa (menu por papel): a página inicial dele é o painel.
  const isSuperuser = user?.role_code === 'superuser';
  const isNutricionista = user?.role_code === 'nutritionist';
  const paginaInicial = isSuperuser ? '/admin' : '/atendimento';
  // Nutricionista (22/12/2026, portal F1 em 31/12/2026): nenhuma tela da Rosa é montada (sem SettingsProvider, sem casca
  // do desktop, sem atendimento, agenda ou alunos da personal). Ela tem só as configurações, a busca de alunos e a ficha
  // somente leitura. Qualquer outro endereço cai na tela "em preparação", que continua sendo a tela inicial.
  if (telaInicialDoPapel(user?.role_code) === TELA_PORTAL_EM_PREPARACAO) {
    return (
      <>
        <FocoNaTroca />
        <Routes>
          <Route path="nutricionista/configuracoes" element={<NutricionistaSettingsPage standalone />} />
          <Route path="nutricionista/alunos" element={<AlunosPage framed={!isMobile} />} />
          <Route path="nutricionista/alunos/:id" element={<FichaSaudePage framed={!isMobile} />} />
          <Route path="*" element={<PortalEmPreparacao framed={!isMobile} />} />
        </Routes>
      </>
    );
  }
  return (
    <SettingsProvider>
      <FocoNaTroca />
      <Routes>
        <Route path="/atendimento" element={<Atendimento framed={!isMobile} />} />
        <Route path="/atendimento/:id" element={<Atendimento framed={!isMobile} />} />
        <Route path="/atendimento/:id/avaliacao" element={<Atendimento framed={!isMobile} assessment />} />
        {isMobile ? (
          <>
            <Route index element={<Navigate to={paginaInicial} replace />} />
            {isSuperuser && <Route path="admin/*" element={<AdminRoutes standalone />} />}
            {isNutricionista && <Route path="nutricionista/configuracoes" element={<NutricionistaSettingsPage standalone />} />}
            <Route path="avisos" element={<MobileNotifications />} />
            <Route path="*" element={<MobileOnlyNotice />} />
          </>
        ) : (
          <Route element={<DesktopShell />}>
            <Route index element={isSuperuser ? <Navigate to="/admin" replace /> : <Dashboard />} />
            <Route path="alunos" element={<StudentsList />} />
            <Route path="alunos/novo" element={<StudentNew />} />
            <Route path="alunos/:id" element={<StudentDetail />} />
            <Route path="exercicios" element={<ExercisesList />} />
            <Route path="exercicios/novo" element={<ExerciseEditor />} />
            <Route path="exercicios/:id" element={<ExerciseEditor />} />
            <Route path="treinos" element={<BlocksList />} />
            <Route path="treinos/novo" element={<BlockEditor />} />
            <Route path="treinos/:id" element={<BlockEditor />} />
            <Route path="blocos/*" element={<Navigate to="/treinos" replace />} />
            <Route path="agenda" element={<AgendaPage />} />
            <Route path="frequencia" element={<AttendancePage />} />
            <Route path="evolucao" element={<EvolutionPage />} />
            <Route path="configuracoes" element={<SettingsPage />} />
            {isSuperuser && <Route path="admin/*" element={<AdminRoutes />} />}
            {isNutricionista && <Route path="nutricionista/configuracoes" element={<NutricionistaSettingsPage />} />}
            <Route path="avisos" element={<NotificationsPage />} />
            <Route path="remarcar/:appointmentId" element={<ReschedulePage />} />
            <Route path="conflitos" element={<ConflictsPage />} />
            <Route path="conflitos/:id" element={<ConflictsPage />} />
            <Route path="*" element={<EmptyState title="Página não encontrada" action={<Link className="btn btn-secondary" to="/">Voltar à visão geral</Link>} />} />
          </Route>
        )}
      </Routes>
    </SettingsProvider>
  );
}

function AuthGate() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="auth-splash" role="status" aria-label="Verificando acesso">
        <Monogram size={48} />
        <span className="spinner" aria-hidden="true" />
      </div>
    );
  }
  if (!user) return <LoginPage />;
  // Senha provisória: só a troca de senha aparece, antes de qualquer tela do sistema (AUTH-307).
  if (user.must_change_password) return <FirstLoginPage />;
  // Sincronização (ADR-0002) fica fora da trava: continua com a tela trancada (decisão do Allan, 21/12/2026).
  // MobileSync só age em celular (detectPlatform pelo user agent), não pela largura da tela.
  // Trava do celular (ADR-0015): tela trancada não mostra dados.
  // Sincronização da Rosa (device, sync) não roda para a nutricionista sem portal (ela não usa essas rotas).
  const sincroniza = telaInicialDoPapel(user.role_code) !== TELA_PORTAL_EM_PREPARACAO;
  return (
    <>
      {sincroniza && <MobileSync />}
      <AppLockGate><IdleLockGate><AuthenticatedApp /></IdleLockGate></AppLockGate>
    </>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <Routes>
        <Route path="/anamnese/:token" element={<PublicAnamnesisPage />} />
        {/* Política de privacidade (M11): pública, sem login. É rota do front; a API não participa. */}
        <Route path="/privacidade" element={<PoliticaPrivacidadePage />} />
        <Route
          path="*"
          element={(
            <AuthProvider>
              <AuthGate />
            </AuthProvider>
          )}
        />
      </Routes>
    </ToastProvider>
  );
}
