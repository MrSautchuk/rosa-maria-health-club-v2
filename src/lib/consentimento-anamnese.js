// Consentimento específico para dado sensível de saúde na anamnese pública (LGPD art. 11, I; M11 da auditoria).
// Função pura: o texto e a caixa ficam em src/features/public/PublicAnamnesisPage.jsx.
// A caixa começa desmarcada e é obrigatória para enviar a ficha.

// Versão do texto da caixa. Mudou o texto, muda a versão: o servidor guarda qual texto o aluno aceitou (LGPD art. 8º §2º).
export const VERSAO_CONSENTIMENTO_ANAMNESE = '2026-12-24-v1';

export const ERRO_CONSENTIMENTO_ANAMNESE = 'Marque a caixa de consentimento para enviar sua ficha.';

/**
 * Confere a caixa de consentimento. Só `true` vale; qualquer outra coisa (desmarcada, ausente) é recusa.
 * @param {unknown} aceito valor da caixa
 * @returns {Record<string, string>} {} quando aceito; senão, o erro ligado ao campo consent_accepted
 */
export function validarConsentimentoAnamnese(aceito) {
  return aceito === true ? {} : { consent_accepted: ERRO_CONSENTIMENTO_ANAMNESE };
}
