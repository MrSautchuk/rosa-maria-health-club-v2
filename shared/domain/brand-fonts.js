// Lista fechada das famílias de letra que o sistema aceita. São só as que já estão instaladas pelos
// pacotes @fontsource do package.json e usadas em src/styles/tokens.css. Família nova exige pacote novo
// e entra pelo tech-lead (ADR). Nada aqui liga a nenhuma tela ainda: é só a lista para uso futuro.

export const BRAND_FONTS = Object.freeze({
  display: Object.freeze({ family: 'Montserrat Variable', package: '@fontsource-variable/montserrat' }),
  body: Object.freeze({ family: 'Manrope Variable', package: '@fontsource-variable/manrope' }),
  // Só o peso 500 é importado (src/main.jsx); outro peso precisa de novo import.
  monogram: Object.freeze({ family: 'Cormorant Garamond', package: '@fontsource/cormorant-garamond' }),
});

export const ALLOWED_FONT_FAMILIES = Object.freeze(Object.values(BRAND_FONTS).map((font) => font.family));

/** Verdadeiro só para as famílias da lista fechada (comparação exata, sem diferenciar maiúsculas). */
export function isAllowedFont(family) {
  if (typeof family !== 'string') return false;
  const wanted = family.trim().toLowerCase();
  return ALLOWED_FONT_FAMILIES.some((allowed) => allowed.toLowerCase() === wanted);
}
