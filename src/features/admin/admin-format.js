// Formatação e rótulos do painel administrativo (textos T-18 a T-22 de docs/design/textos-da-interface.md).
// Funções puras, sem React: cobertas por tests/admin-format.test.js.

/** Tamanho de cada página das listas de auditoria e de erros (contrato: limit = 50). */
export const PAGE_SIZE = 50;

// T-19.3: o código do papel nunca aparece na tela.
export const ROLE_LABELS = { personal: 'Personal', nutritionist: 'Nutricionista', superuser: 'Administrador' };

// T-19.2 e T-19.3b: o estado vem calculado do servidor, na ordem inativo > bloqueado > troca > ativo.
export const STATE_LABELS = {
  ativo: 'Ativo',
  bloqueado: 'Bloqueado',
  troca_pendente: 'Troca de senha pendente',
  inativo: 'Desativado',
};

// T-20.5: códigos gravados pelo servidor na trilha (o filtro envia o código; a tela mostra o nome).
export const ACTION_LABELS = {
  login_ok: 'Entrou no sistema',
  login_falha: 'Não conseguiu entrar',
  troca_senha: 'Trocou a própria senha',
  usuario_criado: 'Criou usuário',
  usuario_alterado: 'Alterou usuário',
  senha_redefinida: 'Redefiniu a senha',
  usuario_desbloqueado: 'Desbloqueou usuário',
  usuario_desativado: 'Desativou usuário',
  usuario_excluido: 'Excluiu usuário',
  aluno_excluido: 'Excluiu aluno',
  configuracao_alterada: 'Alterou configurações',
  sessao_revogada: 'Encerrou uma sessão própria',
  celular_revogado: 'Revogou um celular',
  erro_ignorado: 'Mandou ignorar um tipo de erro',
  erro_volta_a_avisar: 'Voltou a avisar de um tipo de erro',
  nutricionista_leu_ficha: 'Nutricionista abriu a ficha de um aluno',
};

const toOptions = (labels) => Object.entries(labels).map(([value, label]) => ({ value, label }));
export const ROLE_OPTIONS = toOptions(ROLE_LABELS);
export const STATE_OPTIONS = toOptions(STATE_LABELS);
export const ACTION_OPTIONS = toOptions(ACTION_LABELS);

export const roleLabel = (code) => ROLE_LABELS[code] ?? 'Sem papel';
export const stateLabel = (state) => STATE_LABELS[state] ?? 'Desconhecido';
export const actionLabel = (code) => ACTION_LABELS[code] ?? 'Outra ação';

/** Quem fez a ação: "nome (Papel)". Sem usuário identificado, traço. */
export function actorLabel(username, roleCode) {
  if (!username) return '—';
  return roleCode ? `${username} (${roleLabel(roleCode)})` : username;
}

/** Alvo da ação na trilha. O tipo "usuario" vem do servidor; o número é o id da pessoa. */
const SECTION_LABELS = { profile: 'Perfil', inbody: 'Balança InBody', report: 'Modelo do laudo', notices: 'Avisos' };

export function targetLabel(targetType, targetId) {
  if (targetType === 'configuracao_nutricionista') return SECTION_LABELS[targetId] ?? 'Configurações da nutricionista';
  if (targetType === 'configuracao') return 'Configurações do sistema';
  if (targetType === 'celular') return 'Celular';
  if (!targetId) return '—';
  if (targetType === 'usuario') return `Usuário nº ${targetId}`;
  if (targetType === 'sessao') return `Sessão nº ${targetId}`;
  return targetType === 'aluno' ? `Aluno nº ${targetId}` : String(targetId);
}

/** Tela informada no erro; quando o servidor não tem a rota, a lista diz isso. */
export const routeLabel = (route) => route || 'Tela não informada';

/** Corta um texto longo para a linha da lista (o texto inteiro fica no detalhe). */
export function summarize(text, max = 60) {
  const value = String(text ?? '');
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

const pad = (n) => String(n).padStart(2, '0');

function toDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** dd/mm/aaaa, no horário local do computador ou celular. */
export function formatDate(value) {
  const date = toDate(value);
  return date ? `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}` : '—';
}

/** hh:mm. */
export function formatTime(value) {
  const date = toDate(value);
  return date ? `${pad(date.getHours())}:${pad(date.getMinutes())}` : '—';
}

/** dd/mm/aaaa hh:mm (último acesso, T-19.4). */
export function formatDateTime(value) {
  return toDate(value) ? `${formatDate(value)} ${formatTime(value)}` : '—';
}

/** dd/mm/aaaa às hh:mm (linha de erro, T-21.4 e sincronização, T-22.6). */
export function formatDayTimeAt(value) {
  return toDate(value) ? `${formatDate(value)} às ${formatTime(value)}` : '—';
}

/** dd/mm às hh:mm (backup, T-22.5). */
export function formatShortDayTime(value) {
  const date = toDate(value);
  return date ? `${pad(date.getDate())}/${pad(date.getMonth() + 1)} às ${formatTime(value)}` : '—';
}

/** T-19.4: sem acesso registrado, "Nunca entrou". */
export const formatLastLogin = (value) => (toDate(value) ? formatDateTime(value) : 'Nunca entrou');

/** Bytes em gigabytes com vírgula decimal (T-22.3). */
export function formatGigabytes(bytes) {
  const value = Number(bytes);
  return Number.isFinite(value) ? (value / 1024 ** 3).toFixed(1).replace('.', ',') : '—';
}

/** Bytes em megabytes inteiros, com ponto de milhar (T-22.3). */
export function formatMegabytes(bytes) {
  const value = Number(bytes);
  if (!Number.isFinite(value)) return '—';
  return String(Math.round(value / 1024 ** 2)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** T-22.7: "Atualizado às hh:mm". */
export const formatUpdatedAt = (date) => `Atualizado às ${formatTime(date)}`;

const isFilled = (value) => value !== undefined && value !== null && value !== '';

/**
 * Monta a query da API deixando de fora os campos vazios.
 * Ex.: { action: '', user: 'maria', limit: 50 } vira "?user=maria&limit=50".
 */
export function buildQuery(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (isFilled(value)) search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

/** Quantos filtros estão preenchidos (usado em "Filtrar · n filtros", T-20.2). */
export function countFilters(filters) {
  return Object.values(filters).filter(isFilled).length;
}

/** Rótulo do botão de filtros no celular (T-20.2). */
export function filterButtonLabel(count) {
  if (count === 0) return 'Filtrar';
  return `Filtrar · ${count} ${count === 1 ? 'filtro' : 'filtros'}`;
}
