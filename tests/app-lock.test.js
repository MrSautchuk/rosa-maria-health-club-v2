// Regra pura da trava do celular (ADR-0015, RN-11): tempo fora, abrir do zero e quais aparelhos travam.
import { describe, it, expect } from 'vitest';
import {
  LOCK_AFTER_MS, isAndroidShell, isIosSafari, shouldShowInstallHint, lockEnabled, isPhoneUserAgent,
  measureAway, shouldLockAfterAway, initialLockState,
} from '../shared/domain/app-lock.js';

const MIN = 60 * 1000;
const IPHONE_SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const WINDOWS_CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const IPHONE_LANDSCAPE = IPHONE_SAFARI;
const ANDROID_SHELL = 'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 RosaMariaMobileApp/1.0 (Android)';

describe('limite de 5 minutos (RN-11)', () => {
  it('o limite são 5 minutos', () => {
    expect(LOCK_AFTER_MS).toBe(5 * MIN);
  });

  it('exatamente 5 minutos não trava; mais que isso trava', () => {
    expect(shouldLockAfterAway({ wallMs: 5 * MIN, monoMs: 5 * MIN })).toBe(false);
    expect(shouldLockAfterAway({ wallMs: 5 * MIN + 1, monoMs: 5 * MIN + 1 })).toBe(true);
  });

  it('1 minuto fora não trava', () => {
    expect(shouldLockAfterAway({ wallMs: MIN, monoMs: MIN })).toBe(false);
  });

  it('se uma das medidas passa de 5 minutos, trava (aparelho suspenso ou relógio mudado)', () => {
    expect(shouldLockAfterAway({ wallMs: MIN, monoMs: 6 * MIN })).toBe(true);
    expect(shouldLockAfterAway({ wallMs: 6 * MIN, monoMs: MIN })).toBe(true);
  });

  it('relógio voltado para trás não derruba a regra', () => {
    expect(shouldLockAfterAway({ wallMs: -10 * MIN, monoMs: MIN })).toBe(false);
  });

  it('sem medida não trava', () => {
    expect(shouldLockAfterAway(null)).toBe(false);
    expect(shouldLockAfterAway(undefined)).toBe(false);
  });
});

describe('medida do tempo fora', () => {
  it('calcula a diferença nas duas fontes', () => {
    const start = { wall: 1000, mono: 50 };
    const end = { wall: 1000 + 7 * MIN, mono: 50 + 6 * MIN };
    expect(measureAway(start, end)).toEqual({ wallMs: 7 * MIN, monoMs: 6 * MIN });
  });

  it('sem início ou fim não há medida', () => {
    expect(measureAway(null, { wall: 1, mono: 1 })).toBeNull();
    expect(measureAway({ wall: 1, mono: 1 }, undefined)).toBeNull();
  });
});

describe('abrir do zero', () => {
  it('celular sem sessão desbloqueada trava ao abrir', () => {
    expect(initialLockState({ enabled: true, unlockedThisSession: false })).toBe(true);
  });

  it('depois de entrar com a senha nesta página, não trava de novo', () => {
    expect(initialLockState({ enabled: true, unlockedThisSession: true })).toBe(false);
  });

  it('computador (ou casca Android) nunca trava pela web', () => {
    expect(initialLockState({ enabled: false, unlockedThisSession: false })).toBe(false);
  });
});

describe('quais aparelhos têm a trava web', () => {
  it('celular pelo navegador trava (iPhone e Android), sem depender da largura da tela', () => {
    expect(lockEnabled({ userAgent: IPHONE_SAFARI })).toBe(true);
    expect(lockEnabled({ userAgent: IPHONE_LANDSCAPE })).toBe(true);
    expect(lockEnabled({ userAgent: ANDROID_CHROME })).toBe(true);
  });

  it('computador (Windows) nunca trava, mesmo com janela estreita', () => {
    expect(lockEnabled({ userAgent: WINDOWS_CHROME })).toBe(false);
    expect(isPhoneUserAgent(WINDOWS_CHROME)).toBe(false);
  });

  it('a casca Android não ativa a trava web', () => {
    expect(lockEnabled({ userAgent: ANDROID_SHELL })).toBe(false);
  });

  it('reconhece a casca Android pelo user agent do WebView', () => {
    expect(isAndroidShell(ANDROID_SHELL)).toBe(true);
    expect(isAndroidShell(ANDROID_CHROME)).toBe(false);
    expect(isAndroidShell(undefined)).toBe(false);
  });
});

describe('aviso Instale na Tela de Início (só Safari do iPhone fora do app instalado)', () => {
  it('reconhece o Safari do iPhone e não o Chrome do iPhone', () => {
    expect(isIosSafari(IPHONE_SAFARI)).toBe(true);
    expect(isIosSafari(IPHONE_CHROME)).toBe(false);
    expect(isIosSafari(ANDROID_CHROME)).toBe(false);
  });

  it('aparece no Safari do iPhone fora do modo app', () => {
    expect(shouldShowInstallHint({ userAgent: IPHONE_SAFARI, standalone: false })).toBe(true);
  });

  it('não aparece no app já instalado, no Chrome do iPhone nem no Android', () => {
    expect(shouldShowInstallHint({ userAgent: IPHONE_SAFARI, standalone: true })).toBe(false);
    expect(shouldShowInstallHint({ userAgent: IPHONE_CHROME, standalone: false })).toBe(false);
    expect(shouldShowInstallHint({ userAgent: ANDROID_CHROME, standalone: false })).toBe(false);
  });
});
