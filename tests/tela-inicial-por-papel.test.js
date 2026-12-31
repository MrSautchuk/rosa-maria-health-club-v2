// Tela inicial por papel (22/12/2026): a nutricionista sem portal vai para a tela "em preparação";
// superuser vai para o painel; Rosa e papel sem código seguem para o sistema da Rosa.
import { describe, it, expect } from 'vitest';
import {
  telaInicialDoPapel,
  TELA_PORTAL_EM_PREPARACAO,
  TELA_PAINEL_ADMIN,
  TELA_SISTEMA_ROSA,
} from '../shared/domain/tela-inicial-por-papel.js';

describe('tela inicial por papel', () => {
  it('nutricionista vai para a tela "em preparação", sem as telas da Rosa', () => {
    expect(telaInicialDoPapel('nutritionist')).toBe(TELA_PORTAL_EM_PREPARACAO);
  });

  it('superuser vai para o painel de administração', () => {
    expect(telaInicialDoPapel('superuser')).toBe(TELA_PAINEL_ADMIN);
  });

  it('personal (Rosa) vai para o sistema da Rosa', () => {
    expect(telaInicialDoPapel('personal')).toBe(TELA_SISTEMA_ROSA);
  });

  it('sessão sem papel conta como Rosa, como no menu por papel', () => {
    expect(telaInicialDoPapel(undefined)).toBe(TELA_SISTEMA_ROSA);
    expect(telaInicialDoPapel(null)).toBe(TELA_SISTEMA_ROSA);
  });

  it('é uma função pura: o mesmo papel dá sempre a mesma tela', () => {
    expect(telaInicialDoPapel('nutritionist')).toBe(telaInicialDoPapel('nutritionist'));
    expect(telaInicialDoPapel('superuser')).toBe(telaInicialDoPapel('superuser'));
  });
});
