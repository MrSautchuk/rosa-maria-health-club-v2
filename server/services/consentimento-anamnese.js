// Registro do consentimento da anamnese pública (LGPD art. 8º §2º: quem trata o dado precisa provar o aceite).
// Guarda só a data/hora UTC do aceite e a versão do texto. Nunca guarda o texto nem respostas de saúde.

// Versão: 1 a 40 caracteres, só letras, números, ponto e hífen (ex.: "2026-12-24-v1").
const PADRAO_VERSAO = /^[A-Za-z0-9.-]{1,40}$/;

/**
 * Monta o registro do aceite. Só vale consent === true com versão válida.
 * Qualquer outra coisa (ausente, false, versão mal formada) devolve null e nada é gravado.
 * O envio continua válido sem consentimento: a API não exige a caixa (o front exige).
 * @param {object} data corpo do envio público
 * @param {string} agora instante do envio (ISO, UTC)
 * @returns {{accepted_at: string, version: string} | null}
 */
export function buildConsentRecord(data, agora) {
  if (data?.consent !== true) return null;
  const versao = data.consent_version;
  if (typeof versao !== 'string' || !PADRAO_VERSAO.test(versao)) return null;
  return { accepted_at: agora, version: versao };
}
