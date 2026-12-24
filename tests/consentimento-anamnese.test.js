// M11 (auditoria LGPD): a ficha pública só é enviada com o consentimento específico marcado.
import { describe, it, expect } from 'vitest';
import { validarConsentimentoAnamnese, ERRO_CONSENTIMENTO_ANAMNESE } from '../src/lib/consentimento-anamnese.js';

describe('consentimento para dado sensível na anamnese pública', () => {
  it('aceita somente quando a caixa está marcada (true)', () => {
    expect(validarConsentimentoAnamnese(true)).toEqual({});
  });

  it('recusa quando a caixa não está marcada', () => {
    expect(validarConsentimentoAnamnese(false)).toEqual({ consent_accepted: ERRO_CONSENTIMENTO_ANAMNESE });
  });

  it('recusa quando o valor não é exatamente true (sem marcação por padrão)', () => {
    expect(validarConsentimentoAnamnese(undefined)).toEqual({ consent_accepted: ERRO_CONSENTIMENTO_ANAMNESE });
    expect(validarConsentimentoAnamnese(null)).toEqual({ consent_accepted: ERRO_CONSENTIMENTO_ANAMNESE });
    expect(validarConsentimentoAnamnese('true')).toEqual({ consent_accepted: ERRO_CONSENTIMENTO_ANAMNESE });
    expect(validarConsentimentoAnamnese(1)).toEqual({ consent_accepted: ERRO_CONSENTIMENTO_ANAMNESE });
  });

  it('a mensagem de erro é clara e sem termo técnico', () => {
    expect(ERRO_CONSENTIMENTO_ANAMNESE).toBe('Marque a caixa de consentimento para enviar sua ficha.');
  });
});
