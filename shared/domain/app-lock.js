// Trava do PWA no celular (ADR-0015, ADR-0009 §1-2, RN-11, CA-13.2). Regras puras, sem navegador.
// Quem mede o tempo fora (Date.now e performance.now) e quem chama o WebAuthn fica em src/lib/app-lock.js.

/** Depois de quanto tempo fora o celular trava ao voltar (RN-11: 5 minutos). */
export const LOCK_AFTER_MS = 5 * 60 * 1000;

/** User agent da casca Android (MainActivity.java): a trava é a nativa, não a web. */
export const ANDROID_SHELL_PATTERN = /RosaMariaMobileApp/;

/** Navegadores de iPhone que não instalam PWA (Chrome, Firefox, Edge, Opera, etc.). */
const IOS_OTHER_BROWSER = /CriOS|FxiOS|EdgiOS|OPiOS|DuckDuckGo|GSA/;

/** Celular com a casca Android: a trava nativa do ADR-0009 é que vale. */
export function isAndroidShell(userAgent = '') {
  return ANDROID_SHELL_PATTERN.test(userAgent);
}

/** Safari do iPhone ou do iPad (não o Chrome/Firefox dele, que não instalam PWA). */
export function isIosSafari(userAgent = '') {
  return /iPhone|iPad|iPod/.test(userAgent)
    && /Safari/.test(userAgent)
    && !IOS_OTHER_BROWSER.test(userAgent);
}

/** Aviso "Instale na Tela de Início": só no Safari do iPhone e fora do app instalado. */
export function shouldShowInstallHint({ userAgent = '', standalone = false } = {}) {
  return isIosSafari(userAgent) && !standalone;
}

/** Celular pelo navegador (mesmo critério de detectPlatform: iPhone/iPad/iPod ou Android). */
export function isPhoneUserAgent(userAgent = '') {
  return /iPhone|iPad|iPod|Android/i.test(userAgent);
}

/**
 * A trava vale neste aparelho? Pelo aparelho, não pela largura da tela (girar o iPhone muda a largura
 * e um PC estreito não é celular). Fora a casca Android, que tem a trava nativa.
 */
export function lockEnabled({ userAgent = '' } = {}) {
  return isPhoneUserAgent(userAgent) && !isAndroidShell(userAgent);
}

/**
 * Tempo fora medido por duas fontes: `wall` (Date.now, pode mudar com o relógio)
 * e `mono` (performance.now, pode não contar com o aparelho suspenso). `start`/`end` são { wall, mono }.
 */
export function measureAway(start, end) {
  if (!start || !end) return null;
  return {
    wallMs: end.wall - start.wall,
    monoMs: end.mono - start.mono,
  };
}

/** Trava ao voltar? Vale o maior dos dois tempos: qualquer medida acima de 5 minutos trava. */
export function shouldLockAfterAway(away, limitMs = LOCK_AFTER_MS) {
  if (!away) return false;
  const longest = Math.max(Number(away.wallMs) || 0, Number(away.monoMs) || 0);
  return longest > limitMs;
}

/** Abrir do zero (carregar a página) sempre trava, a menos que a sessão já tenha sido desbloqueada. */
export function initialLockState({ enabled = false, unlockedThisSession = false } = {}) {
  return enabled && !unlockedThisSession;
}
