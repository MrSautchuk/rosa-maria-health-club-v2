// Textos e ícones da central de avisos. Os textos são os de docs/design/textos-da-interface.md
// (T-07 e T-11.10); se a documentação mudar, muda aqui também.
import { AlertTriangle, ArrowLeftRight, ArrowUpCircle, HardDrive, MonitorOff, RotateCcw } from 'lucide-react';

/** Plural de "não lido" (T-07.8): 1 não lido, n não lidos. */
export const unreadPhrase = (n) => (n === 1 ? '1 não lido' : `${n} não lidos`);

export const NOTIFICATION_TEXT = {
  pageTitle: 'Avisos',
  // T-07.8: nome do sino para leitor de tela.
  bellLabel: (n) => `Avisos, ${unreadPhrase(n)}`,
  sectionResolve: 'Para resolver',
  sectionOther: 'Outros avisos',
  empty: 'Nenhum aviso. Tudo em ordem.',
  // Só para leitor de tela (T-07.10).
  newForReader: 'Novo',
  markRead: 'Marcar como lido',
  // T-11.10: falta dispensada ("não vai remarcar").
  dismissLink: 'Não vai remarcar',
  dismissTitle: 'Dispensar este aviso?',
  dismissMessage: 'A falta continua no histórico.',
  dismissConfirm: 'Dispensar',
  dismissCancel: 'Voltar',
  dismissed: 'Aviso dispensado.',
  undoLabel: 'Desfazer',
  restored: 'Aviso de volta na lista.',
  loadError: 'Não deu para carregar esta parte.',
};

/** Ícone e verbo do botão de cada tipo de aviso (pacote de front, NotificationItem). */
export const KIND_META = {
  backup_failed: { icon: AlertTriangle, action: 'Resolver' },
  conflict: { icon: ArrowLeftRight, action: 'Resolver' },
  absence: { icon: RotateCcw, action: 'Remarcar' },
  update: { icon: ArrowUpCircle, action: 'Ver detalhes' },
  disk_low: { icon: HardDrive, action: 'Ver detalhes' },
  device_stale: { icon: MonitorOff, action: 'Ver celulares' },
};
