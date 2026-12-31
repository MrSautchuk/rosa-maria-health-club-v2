// Atalho "Administração" no cabeçalho do celular. Só aparece para o superuser (menu por papel, 22/12/2026).
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { useAuth } from '../../lib/auth.jsx';

export function AdminAtalho() {
  const { user } = useAuth();
  if (user?.role_code !== 'superuser') return null;
  return (
    <Link to="/admin" className="admin-atalho" aria-label="Administração" title="Administração">
      <ShieldCheck aria-hidden="true" />
    </Link>
  );
}
