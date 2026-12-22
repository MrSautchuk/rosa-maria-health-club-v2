// Erro de backup com código oficial (RN-06, shared/domain/error-codes.js). Sem banco e sem rede aqui,
// para que o script de restauração (scripts/restaurar-backup.mjs) possa importar este arquivo.
export class BackupError extends Error {
  /**
   * @param {'BKP-101'|'BKP-201'|'BKP-202'|'BKP-901'} code
   * @param {string} message texto técnico curto (o aviso da Rosa vem de error-codes.js)
   */
  constructor(code, message) {
    super(message);
    this.name = 'BackupError';
    this.code = code;
  }
}
