// Mensagens do formulário de avaliação no celular (W09, textos T-09.6 e T-09.7).
import { validateAssessment } from './validation.js';

export const MOBILE_ASSESSMENT_MESSAGES = Object.freeze({
  empty: 'Preencha pelo menos uma medida.',
  invalid: 'Use só números, com vírgula se precisar. Ex.: 64,5',
});

/** T-09.4: sucesso sem computador. A avaliação fica na fila do celular até a próxima conexão. */
export const ASSESSMENT_SAVED_HERE = 'Avaliação guardada neste celular. Ela vai para o computador na próxima conexão.';

/**
 * Uma única mensagem para o aviso do formulário, na ordem do que a Rosa deve corrigir primeiro.
 * @param {Record<string, string>} errors saída de validateAssessment
 * @returns {string|null} null quando não há erro
 */
export function mobileAssessmentMessage(errors) {
  if (errors.date) return errors.date;
  if (errors.values) return MOBILE_ASSESSMENT_MESSAGES.empty;
  if (Object.keys(errors).some((key) => key.startsWith('values.'))) return MOBILE_ASSESSMENT_MESSAGES.invalid;
  return null;
}

/** Atalho: valida os dados digitados no celular e devolve a mensagem para exibir (ou null). */
export function mobileAssessmentError(data) {
  return mobileAssessmentMessage(validateAssessment(data));
}
