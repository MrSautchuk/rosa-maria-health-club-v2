// Tela inicial por papel (decisão do Allan, 22/12/2026). Só dados e regra; a tela fica no front.
// A nutricionista ainda não tem portal: a tela inicial dela é "em preparação" e não chama nenhuma rota da Rosa.
// Superuser vai para o painel de administração; Rosa (personal) e papel sem código seguem para o sistema da Rosa.

export const TELA_PORTAL_EM_PREPARACAO = 'portal-em-preparacao';
export const TELA_PAINEL_ADMIN = 'painel-admin';
export const TELA_SISTEMA_ROSA = 'sistema-rosa';

/**
 * Qual tela o papel vê ao entrar. Função pura: o mesmo papel sempre devolve a mesma tela.
 * Papel sem código (sessão antiga) conta como Rosa, como no menu por papel.
 */
export function telaInicialDoPapel(roleCode) {
  if (roleCode === 'nutritionist') return TELA_PORTAL_EM_PREPARACAO;
  if (roleCode === 'superuser') return TELA_PAINEL_ADMIN;
  return TELA_SISTEMA_ROSA;
}
