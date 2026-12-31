// Itens do painel no menu (barra lateral, só para o superuser). Nomes, ordem e destinos vêm de
// shared/domain/menu-por-papel.js (uma lista só); aqui ficam apenas os ícones de cada item.
import { Activity, HeartPulse, IdCard, ScrollText, ShieldCheck, TriangleAlert, UserCog } from 'lucide-react';
import { menuDoPapel } from '../../../shared/domain/menu-por-papel.js';

const ICONES = {
  'admin-monitoramento': Activity,
  'admin-alunos': IdCard,
  'admin-saude': HeartPulse,
  'admin-usuarios': UserCog,
  'admin-erros': TriangleAlert,
  'admin-auditoria': ScrollText,
};

const grupoAdmin = menuDoPapel('superuser').grupos[0];

export const ADMIN_PAGES = grupoAdmin.itens.map((item) => ({ to: item.to, label: item.label, icon: ICONES[item.id] }));

export const ADMIN_NAV_GROUP = { id: grupoAdmin.id, label: grupoAdmin.label, icon: ShieldCheck, items: ADMIN_PAGES };
