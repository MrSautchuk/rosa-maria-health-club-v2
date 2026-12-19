// Erros esperados do servidor (padroes.md §1). O tratador de erros transforma um AppError em JSON
// { error, code, errors }. Códigos RN-06 (BKP-101 etc.) só valem se estiverem na lista oficial.
import { ERROR_CODE_FORMAT, getErrorCode } from '../../shared/domain/error-codes.js';

export class AppError extends Error {
  /**
   * @param {number} status código HTTP
   * @param {string} message mensagem em português, exibível ao usuário
   * @param {object} [extra] dados para a interface decidir (ex.: code, usage, errors)
   */
  constructor(status, message, extra = {}) {
    super(message);
    assertKnownCode(extra.code);
    this.status = status;
    this.code = extra.code;
    this.extra = extra;
  }
}

// RN-06: código no formato de área fora da lista lança na hora (falha de programação, não da Rosa).
// Códigos de negócio (CAPACITY, BLOCK_IN_USE, STUDENT_CONFLICT) não têm esse formato e passam direto.
function assertKnownCode(code) {
  if (typeof code === 'string' && ERROR_CODE_FORMAT.test(code)) getErrorCode(code);
}

export const notFound = (what) => new AppError(404, `${what} não encontrado.`);

export function assertValid(errors) {
  if (Object.keys(errors).length > 0) {
    throw new AppError(422, 'Revise os campos destacados.', { errors });
  }
}
