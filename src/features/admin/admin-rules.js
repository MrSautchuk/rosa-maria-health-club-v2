// Regras de tela do painel administrativo: validação de formulários, último superusuário, filtros de pessoas
// e mensagens de falha. Funções puras, cobertas por tests/admin-rules.test.js.

/** Textos exatos das telas W18 a W21 (T-19.5, T-19.11, T-21.2 e T-18.4). */
export const MSG = {
  name: 'Informe o nome completo.',
  username: 'Use pelo menos 3 caracteres: letras, números, ponto, traço ou sublinhado.',
  taken: 'Já existe um usuário com este login. Escolha outro.',
  contact: 'Use no máximo 120 caracteres.',
  dateRange: 'A data final não pode ser antes da data inicial.',
  ownRole: 'Você não pode alterar o seu próprio papel nem desativar a sua própria conta.',
  lastSuperuser: 'Não é possível rebaixar, desativar ou excluir o último superusuário ativo.',
  ownDelete: 'Você não pode excluir a sua própria conta.',
  forbidden: 'Seu acesso não permite esta ação.',
  noSecret: 'Não deu para mostrar a senha. Redefina a senha da pessoa para criar uma nova.',
};

const USERNAME_PATTERN = /^[A-Za-z0-9._-]+$/;
const CONTACT_MAX = 120;

/** Usuário: pelo menos 3 caracteres, só letras, números, ponto, traço ou sublinhado (T-19.5). */
export function isValidUsername(value) {
  const text = String(value ?? '');
  return text.length >= 3 && USERNAME_PATTERN.test(text);
}

/** Valida o formulário de Novo usuário (criar) ou Editar (sem usuário). Devolve só os campos com erro. */
export function validateUserForm(values, { isCreate }) {
  const errors = {};
  if (!String(values.name ?? '').trim()) errors.name = MSG.name;
  if (isCreate && !isValidUsername(values.username)) errors.username = MSG.username;
  if (String(values.contact ?? '').length > CONTACT_MAX) errors.contact = MSG.contact;
  return errors;
}

export const isSelf = (user, currentUserId) => user.id === currentUserId;

/**
 * RN do último administrador: a pessoa é superuser, está ativa e é a única superuser ativa.
 * O servidor recusa de qualquer jeito (T-19.11b); a tela só desabilita antes.
 */
export function isLastActiveSuperuser(users, user) {
  if (user.role_code !== 'superuser' || !user.active) return false;
  return users.filter((u) => u.role_code === 'superuser' && u.active).length === 1;
}

/**
 * Motivos (T-19.11) que bloqueiam papel, "Pessoa ativa" e exclusão.
 * Cada campo é um texto para mostrar, ou null quando a ação está liberada.
 */
export function userLockReasons(users, user, currentUserId) {
  if (isSelf(user, currentUserId)) {
    return { role: MSG.ownRole, active: MSG.ownRole, remove: MSG.ownDelete };
  }
  if (isLastActiveSuperuser(users, user)) {
    return { role: MSG.lastSuperuser, active: MSG.lastSuperuser, remove: MSG.lastSuperuser };
  }
  return { role: null, active: null, remove: null };
}

/** Busca por nome ou usuário e filtros de papel e estado (tudo feito na tela, a lista é pequena). */
export function filterUsers(users, { query = '', role = '', state = '' }) {
  const term = query.trim().toLowerCase();
  return users.filter((user) => {
    const matchesText = !term
      || String(user.name ?? '').toLowerCase().includes(term)
      || String(user.username ?? '').toLowerCase().includes(term);
    return matchesText && (!role || user.role_code === role) && (!state || user.state === state);
  });
}

/** Datas no formato AAAA-MM-DD comparam direto como texto. Devolve o erro ou null. */
export function dateRangeError(from, to) {
  return from && to && to < from ? MSG.dateRange : null;
}

/** Falha de uma ação: 403 vira T-18.4 (AUTH-306); qualquer outra vira o texto da tela com ERRO-500. */
export function failureMessage(error, fallback) {
  if (error?.status === 403) return { message: MSG.forbidden, code: 'AUTH-306' };
  return { message: fallback, code: 'ERRO-500' };
}

/** Falha de ação: 422 do servidor traz a causa em texto (T-19.11); o resto segue o padrão da tela. */
export function serverFailure(error, fallback) {
  if (error?.status === 422 && error.message) return { message: error.message };
  return failureMessage(error, fallback);
}

/** Mesma falha em uma linha, para o aviso (toast). */
export function failureLine(error, fallback) {
  const { message, code } = failureMessage(error, fallback);
  return `${message} Cód. de erro ${code}`;
}

/** Senha provisória da resposta; sem ela, null (a tela mostra T-19.15). */
export function secretOf(response) {
  const password = response?.temporary_password;
  return typeof password === 'string' && password ? password : null;
}
