// Testes das regras de tela do painel administrativo: formulário de usuário, último superusuário,
// motivos de ação bloqueada (T-19.11), busca de pessoas, data inicial e final, e mensagens de falha.
import { describe, it, expect } from 'vitest';
import {
  dateRangeError, failureLine, failureMessage, filterUsers, isLastActiveSuperuser, isValidUsername,
  MSG, secretOf, userLockReasons, validateUserForm,
} from '../src/features/admin/admin-rules.js';

const ALLAN = { id: 1, name: 'Allan', username: 'allan', role_code: 'superuser', active: true, state: 'ativo' };
const MARIA = { id: 2, name: 'Maria Silva', username: 'maria.silva', role_code: 'personal', active: true, state: 'ativo' };
const LUCIA = { id: 3, name: 'Lúcia', username: 'lucia', role_code: 'nutritionist', active: false, state: 'inativo' };

describe('validação do formulário de usuário (T-19.5)', () => {
  const valid = { name: 'Maria', username: 'maria.silva', role_code: 'personal', contact: '' };

  it('formulário correto não tem erro', () => {
    expect(validateUserForm(valid, { isCreate: true })).toEqual({});
  });

  it('nome vazio ou só com espaços pede o nome completo', () => {
    expect(validateUserForm({ ...valid, name: '   ' }, { isCreate: true }).name).toBe(MSG.name);
  });

  it('usuário com menos de 3 caracteres ou com caractere proibido', () => {
    expect(validateUserForm({ ...valid, username: 'ab' }, { isCreate: true }).username).toBe(MSG.username);
    expect(validateUserForm({ ...valid, username: 'ma ria' }, { isCreate: true }).username).toBe(MSG.username);
  });

  it('na edição o usuário não é validado (não pode ser trocado)', () => {
    expect(validateUserForm({ ...valid, username: '' }, { isCreate: false })).toEqual({});
  });

  it('contato acima de 120 caracteres', () => {
    expect(validateUserForm({ ...valid, contact: 'x'.repeat(121) }, { isCreate: true }).contact).toBe(MSG.contact);
  });

  it('regra do usuário: letras, números, ponto, traço e sublinhado', () => {
    expect(isValidUsername('a_b-c.1')).toBe(true);
    expect(isValidUsername('açúcar')).toBe(false);
    expect(isValidUsername(undefined)).toBe(false);
  });
});

describe('último superusuário e motivos de bloqueio (T-19.11)', () => {
  it('é o último quando é o único superuser ativo', () => {
    expect(isLastActiveSuperuser([ALLAN, MARIA], ALLAN)).toBe(true);
  });

  it('não é o último quando há outro superuser ativo', () => {
    const second = { ...MARIA, id: 9, role_code: 'superuser' };
    expect(isLastActiveSuperuser([ALLAN, second], ALLAN)).toBe(false);
  });

  it('superuser desativado não conta como o último', () => {
    const inactive = { ...ALLAN, active: false };
    expect(isLastActiveSuperuser([inactive, MARIA], inactive)).toBe(false);
  });

  it('você mesmo: papel e ativo bloqueados, e exclusão com o texto próprio', () => {
    const reasons = userLockReasons([ALLAN, MARIA], ALLAN, 1);
    expect(reasons.role).toBe(MSG.ownRole);
    expect(reasons.active).toBe(MSG.ownRole);
    expect(reasons.remove).toBe(MSG.ownDelete);
  });

  it('último superuser (outra pessoa logada): motivo b para tudo', () => {
    const reasons = userLockReasons([ALLAN, MARIA], ALLAN, 2);
    expect(reasons).toEqual({ role: MSG.lastSuperuser, active: MSG.lastSuperuser, remove: MSG.lastSuperuser });
  });

  it('pessoa comum: nada bloqueado', () => {
    expect(userLockReasons([ALLAN, MARIA], MARIA, 1)).toEqual({ role: null, active: null, remove: null });
  });
});

describe('busca e filtros de pessoas', () => {
  const people = [ALLAN, MARIA, LUCIA];

  it('busca por nome ou usuário, sem diferenciar maiúscula', () => {
    expect(filterUsers(people, { query: 'SILVA' })).toEqual([MARIA]);
    expect(filterUsers(people, { query: 'allan' })).toEqual([ALLAN]);
  });

  it('filtra por papel e por estado juntos', () => {
    expect(filterUsers(people, { role: 'personal', state: 'ativo' })).toEqual([MARIA]);
    expect(filterUsers(people, { state: 'inativo' })).toEqual([LUCIA]);
  });

  it('sem filtro, devolve tudo', () => {
    expect(filterUsers(people, {})).toHaveLength(3);
  });
});

describe('data inicial e final (filtros de auditoria e erros)', () => {
  it('fim antes do início gera erro', () => {
    expect(dateRangeError('2026-12-10', '2026-12-01')).toBe(MSG.dateRange);
  });

  it('mesma data ou fim depois do início está certo, e campo vazio também', () => {
    expect(dateRangeError('2026-12-10', '2026-12-10')).toBeNull();
    expect(dateRangeError('2026-12-01', '2026-12-10')).toBeNull();
    expect(dateRangeError('', '2026-12-10')).toBeNull();
  });
});

describe('mensagens de falha (T-18.4 e T-00.2)', () => {
  it('403 vira o texto de acesso negado com AUTH-306', () => {
    expect(failureMessage({ status: 403 }, 'outro')).toEqual({ message: 'Seu acesso não permite esta ação.', code: 'AUTH-306' });
  });

  it('outra falha usa o texto da tela com ERRO-500', () => {
    expect(failureMessage({ status: 500 }, 'Não deu para carregar.')).toEqual({ message: 'Não deu para carregar.', code: 'ERRO-500' });
  });

  it('linha para o aviso junta a mensagem e o código', () => {
    expect(failureLine({ status: 500 }, 'Não deu.')).toBe('Não deu. Cód. de erro ERRO-500');
  });
});

describe('senha provisória na resposta', () => {
  it('devolve a senha quando existe', () => {
    expect(secretOf({ temporary_password: 'Abcd-2345-EFGH-kmnp' })).toBe('Abcd-2345-EFGH-kmnp');
  });

  it('sem senha ou senha vazia devolve null (T-19.15)', () => {
    expect(secretOf({})).toBeNull();
    expect(secretOf({ temporary_password: '' })).toBeNull();
    expect(secretOf(undefined)).toBeNull();
  });
});
