// Rotas do painel administrativo (/admin). Só o superuser entra; para os outros papéis a página é a mesma
// "Página não encontrada" das demais rotas, sem mencionar o painel (spec, "Quem usa").
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import { EmptyState } from '../../components/ui.jsx';
import { useAuth } from '../../lib/auth.jsx';
import { AdminLayout } from './AdminLayout.jsx';
import { HealthPage } from './HealthPage.jsx';
import { MonitorPage } from './MonitorPage.jsx';
import { UsersPage } from './UsersPage.jsx';
import { ErrorsPage } from './ErrorsPage.jsx';
import { AuditPage } from './AuditPage.jsx';
import { AdminStudentsPage } from './AdminStudentsPage.jsx';
import { AdminSettingsPage } from './AdminSettingsPage.jsx';

function NotFound({ standalone, paraAdmin = false }) {
  // O superuser volta ao painel (a Rosa e a nutricionista não sabem que ele existe).
  const target = paraAdmin ? '/admin/saude' : standalone ? '/atendimento' : '/';
  const label = paraAdmin ? 'Ir para a saúde do sistema' : standalone ? 'Ir para o atendimento' : 'Voltar à visão geral';
  return (
    <EmptyState title="Página não encontrada" action={<Link className="btn btn-secondary admin-action" to={target}>{label}</Link>} />
  );
}

/** Rotas do painel. standalone = celular (sem barra lateral); no computador fica dentro do menu do sistema. */
export function AdminRoutes({ standalone = false }) {
  const { user } = useAuth();
  if (user?.role_code !== 'superuser') {
    return <AdminLayout standalone={standalone} plain><NotFound standalone={standalone} /></AdminLayout>;
  }
  return (
    <AdminLayout standalone={standalone}>
      <Routes>
        <Route index element={<Navigate to="saude" replace />} />
        <Route path="saude" element={<HealthPage />} />
        <Route path="monitoramento" element={<MonitorPage />} />
        <Route path="usuarios" element={<UsersPage />} />
        <Route path="erros" element={<ErrorsPage />} />
        <Route path="auditoria" element={<AuditPage />} />
        <Route path="alunos" element={<AdminStudentsPage />} />
        <Route path="configuracoes" element={<AdminSettingsPage />} />
        <Route path="*" element={<NotFound standalone={standalone} paraAdmin />} />
      </Routes>
    </AdminLayout>
  );
}
