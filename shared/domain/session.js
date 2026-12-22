// Duração do acesso (sessão de login por senha). Fonte única: o servidor usa para expirar a sessão
// no banco e para o cookie rm_session. A contagem começa no login e NÃO renova com o uso (decisão do Allan,
// 21/12/2026): depois de 30 dias a senha volta a ser pedida. O token do aparelho (celular) não usa esta
// duração: ele só deixa de valer por revogação (ADR-0012, ADR-0015).

/** Dias de acesso por senha, contados desde o login. */
export const SESSION_DURATION_DAYS = 30;

/** Mesma duração em milissegundos (banco e cookie). */
export const SESSION_TTL_MS = SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000;
