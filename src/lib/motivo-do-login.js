// Motivo de a pessoa ter voltado ao login (hoje, só a trava por ociosidade no computador).
// A trava grava o motivo antes de encerrar a sessão; a tela de login lê, mostra uma vez e apaga.
// Fica no sessionStorage (sobrevive a recarregar a página; some ao fechar a aba). Sem acesso a ele,
// o armazenamento-local usa uma cópia em memória, então o aviso segue funcionando na mesma página.
import { armazenamentoLocal } from './armazenamento-local.js';

export const CHAVE_MOTIVO_LOGIN = 'rm_motivo_login_v1';
export const MOTIVO_OCIOSIDADE = 'ociosidade';

// T-30: texto exibido na tela de login (a aprovar pelo Allan).
const TEXTOS_DO_MOTIVO = Object.freeze({
  [MOTIVO_OCIOSIDADE]: 'Usuário bloqueado por ociosidade.',
});

/** Armazenamento de sessão (com fallback em memória). Quem chama pode passar outro para testes. */
export function armazenamentoDaSessao(escopo = globalThis) {
  // O getter faz o acesso dentro do try de armazenamentoLocal (SecurityError com armazenamento bloqueado).
  return armazenamentoLocal({ get localStorage() { return escopo.sessionStorage; } });
}

/** Texto do motivo; null para motivo desconhecido. */
export function textoDoMotivo(motivo) {
  return Object.prototype.hasOwnProperty.call(TEXTOS_DO_MOTIVO, motivo) ? TEXTOS_DO_MOTIVO[motivo] : null;
}

/** Grava o motivo. Um motivo desconhecido não grava nada; falha de armazenamento não impede a saída. */
export function gravarMotivoLogin(storage, motivo) {
  if (textoDoMotivo(motivo) === null) return;
  try {
    storage?.setItem(CHAVE_MOTIVO_LOGIN, motivo);
  } catch {
    // sem gravação, a tela de login simplesmente não mostra o motivo
  }
}

/** Lê o motivo guardado sem apagá-lo (a tela de login apaga depois de mostrar). Null se não há motivo válido. */
export function lerMotivoLogin(storage) {
  try {
    const motivo = storage?.getItem(CHAVE_MOTIVO_LOGIN) ?? null;
    return textoDoMotivo(motivo) === null ? null : motivo;
  } catch {
    return null;
  }
}

/** Apaga o motivo: depois disso a leitura devolve null (mostrado uma vez). */
export function apagarMotivoLogin(storage) {
  try {
    storage?.removeItem(CHAVE_MOTIVO_LOGIN);
  } catch {
    // nada a fazer: o pior caso é repetir o aviso na próxima vez
  }
}
