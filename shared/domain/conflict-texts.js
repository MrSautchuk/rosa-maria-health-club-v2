// Textos dos conflitos (docs/design/textos-da-interface.md, T-10). Servidor e tela usam a mesma lista.
// Só português de quem usa o sistema: nada de termo técnico.

export const CONFLICT_TEXT = {
  pageTitle: 'Marcação para conferir', // T-10.1
  explain: 'Esta marcação foi mudada no celular e no computador antes de eles se falarem. Ficou valendo a mais recente. Confira se está certo.', // T-10.2
  valuing: 'Valendo agora',
  other: 'Outra versão',
  fromPhone: (name) => `Feita no celular (${name})`, // T-10.3
  fromComputer: 'Feita no computador',
  keep: 'Manter como está', // T-10.4
  swap: 'Trocar pela outra versão',
  done: 'Conferido.', // T-10.5
  next: (i, n) => `Próximo (${i} de ${n})`,
  back: 'Voltar aos avisos',
  swapBlocked: (date, time) => `Não dá para trocar: essa falta já foi remarcada para ${date} às ${time}. Para valer a presença, desfaça a remarcação na agenda primeiro.`, // T-10.6
  overviewCount: (n) => `${n} marcações para conferir`, // T-10.7
  rejected: (reason) => `Esta marcação feita no celular não pôde ser usada: ${reason}. Nada foi alterado.`, // T-10.8
  rejectedOk: 'Entendi',
  noticeTitle: 'Marcação para conferir',
  noticeRejected: 'Marcação recusada',
  noticeBody: 'Esta marcação foi mudada no celular e no computador. Confira qual vale.',
  noticeRejectedBody: 'Uma marcação feita no celular não pôde ser usada. Confira o caso.',
  alreadyDone: 'Esta marcação já foi conferida.',
  invalidChoice: 'Escolha manter ou trocar.',
  notSwappable: 'Não há outra versão para trocar.',
};

/** Data no formato da tela: 'AAAA-MM-DD' -> 'dd/mm'. */
export function shortDate(date) {
  const [, month, day] = String(date).split('-');
  return `${day}/${month}`;
}

// Motivo da recusa (T-10.8), a partir do código SYNC-2xx que o envio devolveu.
const REJECT_REASONS = {
  'SYNC-202': 'o atendimento não existe mais',
  'SYNC-203': 'o aluno está inativo',
  'SYNC-204': 'o aluno está com falta neste atendimento',
  'SYNC-205': 'a medida não existe mais',
};

export function rejectReason(errorCode) {
  return REJECT_REASONS[errorCode] ?? 'os dados não puderam ser aplicados';
}
