// Trava por falta de uso no computador (RN-11, ADR-0015 §10). Regras puras, sem navegador:
// o relógio entra por parâmetro. Quem escuta as interações e mostra a tela fica em
// src/features/lock/IdleLockGate.jsx.
import { isAndroidShell, isPhoneUserAgent } from '../../shared/domain/app-lock.js';

/** Sem uso por 15 minutos no computador trava sozinho (RN-11). */
export const LIMITE_INATIVIDADE_MS = 15 * 60 * 1000;

/** O aviso W16 aparece nos últimos 60 segundos (T-16.1). */
export const AVISO_ANTES_MS = 60 * 1000;

/**
 * A trava por falta de uso vale neste aparelho? Só no computador: fora do modo celular
 * (src/lib/modo-de-tela.js) e fora de celular e da casca Android (que têm a trava própria, de 5 min).
 */
export function ehTravaDoComputador({ modoCelular = false, userAgent = '' } = {}) {
  return !modoCelular && !isPhoneUserAgent(userAgent) && !isAndroidShell(userAgent);
}

/**
 * Tempo que falta até travar, medido pelo carimbo da última interação (Date.now).
 * Se o relógio voltou para trás, não passa de um limite cheio.
 */
export function tempoRestanteMs({ ultimaAtividadeMs, agoraMs, limiteMs = LIMITE_INATIVIDADE_MS }) {
  const ocioso = Math.max(0, agoraMs - ultimaAtividadeMs);
  return Math.max(0, limiteMs - ocioso);
}

/**
 * 'ativo' (nada a fazer), 'aviso' (faltam até avisoMs: mostrar W16) ou 'travar'.
 * Um computador suspenso ou uma aba escondida por mais que o limite cai direto em 'travar'.
 */
export function estadoInatividade({
  ultimaAtividadeMs, agoraMs, limiteMs = LIMITE_INATIVIDADE_MS, avisoMs = AVISO_ANTES_MS,
}) {
  const restante = tempoRestanteMs({ ultimaAtividadeMs, agoraMs, limiteMs });
  if (restante <= 0) return 'travar';
  if (restante <= avisoMs) return 'aviso';
  return 'ativo';
}

/** Segundos da contagem do aviso, arredondados para cima (60 s ao começar, nunca 0 antes de travar). */
export function segundosDoAviso(restanteMs) {
  return Math.max(1, Math.ceil(restanteMs / 1000));
}

/** "0:30", "14:05": minutos e segundos da contagem (T-16.1 {m:ss}). */
export function formatarMinSeg(totalSegundos) {
  const segundos = Math.max(0, Math.floor(totalSegundos));
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;
}
