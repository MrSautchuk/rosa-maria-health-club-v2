// Testes da regra de senha de 31/12/2026 (ADR-0012): maiúscula e caractere especial, além do que já existia.
// Cobre a função pura compartilhada e as senhas geradas (provisória e conta inicial).
import { describe, it, expect } from 'vitest';
import { findPasswordProblem } from '../shared/domain/regra-de-senha.js';
import { generateTemporaryPassword, randomSecret } from '../server/services/temporary-password.js';

const UPPER_MSG = /pelo menos uma letra maiúscula/;
const SPECIAL_MSG = /pelo menos um caractere especial, como ! \? # @ ou %/;

describe('maiúscula', () => {
  it('recusa senha sem nenhuma letra maiúscula', () => {
    expect(findPasswordProblem('cafe-da-manha-2026', 'rosa')).toMatch(UPPER_MSG);
  });

  it('aceita maiúscula acentuada (É conta como maiúscula)', () => {
    expect(findPasswordProblem('Éclair-cafe26', 'rosa')).toBeNull();
  });
});

describe('caractere especial', () => {
  it('recusa senha só com letras e números', () => {
    expect(findPasswordProblem('Cafemanha2026X', 'rosa')).toMatch(SPECIAL_MSG);
  });

  it('espaço NÃO conta como especial', () => {
    expect(findPasswordProblem('Cafe manha 26', 'rosa')).toMatch(SPECIAL_MSG);
  });

  it('letra acentuada NÃO conta como especial', () => {
    expect(findPasswordProblem('Cafés manhã26', 'rosa')).toMatch(SPECIAL_MSG);
  });

  it('acento solto (forma decomposta, "e" + acento) NÃO conta como especial', () => {
    expect(findPasswordProblem('Cafe\u0301manha26', 'rosa')).toMatch(SPECIAL_MSG);
  });

  it('aceita qualquer símbolo que não seja letra nem número', () => {
    expect(findPasswordProblem('Cafemanha2026!', 'rosa')).toBeNull();
    expect(findPasswordProblem('Cafe#manha26', 'rosa')).toBeNull();
  });
});

describe('tamanho, senha comum e nome de usuário (regras que já existiam)', () => {
  it('10 caracteres exatos passam e 9 são recusados', () => {
    expect(findPasswordProblem('Cafe-manha', 'rosa')).toBeNull();
    expect(findPasswordProblem('Cafe-manh', 'rosa')).toMatch(/pelo menos 10 caracteres/);
  });

  it('128 caracteres passam e 129 são recusados', () => {
    expect(findPasswordProblem('Ab#'.repeat(42) + 'Ab', 'rosa')).toBeNull();
    expect(findPasswordProblem('Ab#'.repeat(43), 'rosa')).toMatch(/no máximo 128 caracteres/);
  });

  it('senha comum é recusada, mesmo com maiúscula e especial', () => {
    expect(findPasswordProblem('Rosamaria123', 'rosa')).toMatch(/muito comum/);
  });

  it('senha igual ao usuário é recusada', () => {
    expect(findPasswordProblem('Rosa.Maria', 'rosa.maria')).toMatch(/igual ao nome de usuário/);
  });

  it('a primeira falha é a que aparece (ordem: tamanho, comum, usuário, maiúscula, especial)', () => {
    expect(findPasswordProblem('curta', 'rosa')).toMatch(/pelo menos 10 caracteres/);
    expect(findPasswordProblem('cafemanhaxx', 'rosa')).toMatch(UPPER_MSG);
  });
});

describe('senhas geradas sempre passam na regra', () => {
  it('senha provisória gerada 200 vezes é sempre válida (maiúscula e especial)', () => {
    for (let i = 0; i < 200; i += 1) {
      const password = generateTemporaryPassword('ana');
      expect(findPasswordProblem(password, 'ana')).toBeNull();
      expect(password).toMatch(/\p{Lu}/u);
      expect(password).toMatch(/[^\p{L}\p{N}\s]/u);
    }
  });

  it('senha da conta inicial (com símbolo) gerada 200 vezes é sempre válida', () => {
    for (let i = 0; i < 200; i += 1) {
      const password = randomSecret(20, { withSymbol: true });
      expect(password).toHaveLength(20);
      expect(findPasswordProblem(password, 'rosa')).toBeNull();
    }
  });
});
