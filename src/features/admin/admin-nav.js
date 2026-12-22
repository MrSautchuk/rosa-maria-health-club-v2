// Itens do painel no menu (barra lateral, só para o superuser). Nomes e ordem do T-18.1 e da W22.
import { HeartPulse, ScrollText, ShieldCheck, TriangleAlert, UserCog } from 'lucide-react';

export const ADMIN_PAGES = [
  { to: '/admin/saude', label: 'Saúde do sistema', icon: HeartPulse },
  { to: '/admin/usuarios', label: 'Usuários', icon: UserCog },
  { to: '/admin/erros', label: 'Erros', icon: TriangleAlert },
  { to: '/admin/auditoria', label: 'Auditoria', icon: ScrollText },
];

export const ADMIN_NAV_GROUP = { id: 'administracao', label: 'Administração', icon: ShieldCheck, items: ADMIN_PAGES };
