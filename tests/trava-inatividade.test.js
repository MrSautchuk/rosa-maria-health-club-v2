// Trava por falta de uso no computador (RN-11, ADR-0015 §10): cálculo puro, relógio injetável.
import { describe, it, expect } from 'vitest';
import {
  AVISO_ANTES_MS, LIMITE_INATIVIDADE_MS, ehTravaDoComputador, estadoInatividade,
  formatarMinSeg, segundosDoAviso, tempoRestanteMs,
} from '../src/lib/trava-inatividade.js';

const MIN = 60 * 1000;
const UA_PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0 Safari/537.36';
const UA_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1';
const UA_ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36';
const UA_SHELL = `${UA_ANDROID} RosaMariaMobileApp/1.0`;

describe('constantes da regra', () => {
  it('trava em 15 minutos e avisa 60 segundos antes', () => {
    expect(LIMITE_INATIVIDADE_MS).toBe(15 * MIN);
    expect(AVISO_ANTES_MS).toBe(60 * 1000);
  });
});

describe('tempoRestanteMs', () => {
  const ultima = 1_000_000;

  it('começa com o limite cheio', () => {
    expect(tempoRestanteMs({ ultimaAtividadeMs: ultima, agoraMs: ultima })).toBe(15 * MIN);
  });

  it('diminui pelo tempo sem uso', () => {
    expect(tempoRestanteMs({ ultimaAtividadeMs: ultima, agoraMs: ultima + 14 * MIN })).toBe(MIN);
  });

  it('zera no limite e não fica negativo depois', () => {
    expect(tempoRestanteMs({ ultimaAtividadeMs: ultima, agoraMs: ultima + 15 * MIN })).toBe(0);
    expect(tempoRestanteMs({ ultimaAtividadeMs: ultima, agoraMs: ultima + 3 * 60 * MIN })).toBe(0);
  });

  it('relógio que voltou para trás conta como limite cheio, não como tempo negativo', () => {
    expect(tempoRestanteMs({ ultimaAtividadeMs: ultima, agoraMs: ultima - 5 * MIN })).toBe(15 * MIN);
  });

  it('aceita outro limite para teste', () => {
    expect(tempoRestanteMs({ ultimaAtividadeMs: 0, agoraMs: 30, limiteMs: 100 })).toBe(70);
  });
});

describe('estadoInatividade', () => {
  const ultima = 5_000_000;
  const em = (minutos) => ultima + minutos * MIN;

  it('fica ativo enquanto falta mais de 60 segundos', () => {
    expect(estadoInatividade({ ultimaAtividadeMs: ultima, agoraMs: em(0) })).toBe('ativo');
    expect(estadoInatividade({ ultimaAtividadeMs: ultima, agoraMs: em(13) })).toBe('ativo');
    expect(estadoInatividade({ ultimaAtividadeMs: ultima, agoraMs: em(14) - 1 })).toBe('ativo');
  });

  it('entra em aviso nos últimos 60 segundos, inclusive no instante exato', () => {
    expect(estadoInatividade({ ultimaAtividadeMs: ultima, agoraMs: em(14) })).toBe('aviso');
    expect(estadoInatividade({ ultimaAtividadeMs: ultima, agoraMs: em(14.5) })).toBe('aviso');
    expect(estadoInatividade({ ultimaAtividadeMs: ultima, agoraMs: em(15) - 1 })).toBe('aviso');
  });

  it('trava quando chega a 15 minutos', () => {
    expect(estadoInatividade({ ultimaAtividadeMs: ultima, agoraMs: em(15) })).toBe('travar');
  });

  it('computador suspenso ou aba escondida por horas trava direto, sem passar pelo aviso', () => {
    expect(estadoInatividade({ ultimaAtividadeMs: ultima, agoraMs: em(180) })).toBe('travar');
  });

  it('uma interação recente volta o estado para ativo', () => {
    const interacao = em(14.5);
    expect(estadoInatividade({ ultimaAtividadeMs: interacao, agoraMs: interacao })).toBe('ativo');
  });
});

describe('segundosDoAviso', () => {
  it('arredonda para cima e nunca mostra zero', () => {
    expect(segundosDoAviso(60 * 1000)).toBe(60);
    expect(segundosDoAviso(59 * 1000 + 1)).toBe(60);
    expect(segundosDoAviso(59 * 1000)).toBe(59);
    expect(segundosDoAviso(1)).toBe(1);
    expect(segundosDoAviso(0)).toBe(1);
  });
});

describe('formatarMinSeg', () => {
  it('formata minutos e segundos com dois dígitos nos segundos', () => {
    expect(formatarMinSeg(60)).toBe('1:00');
    expect(formatarMinSeg(65)).toBe('1:05');
    expect(formatarMinSeg(605)).toBe('10:05');
    expect(formatarMinSeg(30)).toBe('0:30');
  });

  it('trata valores fora da faixa sem mostrar negativo', () => {
    expect(formatarMinSeg(-5)).toBe('0:00');
    expect(formatarMinSeg(0)).toBe('0:00');
  });
});

describe('ehTravaDoComputador', () => {
  it('vale no computador (fora do modo celular e fora do celular)', () => {
    expect(ehTravaDoComputador({ modoCelular: false, userAgent: UA_PC })).toBe(true);
  });

  it('não vale no modo celular, mesmo com um navegador de computador', () => {
    expect(ehTravaDoComputador({ modoCelular: true, userAgent: UA_PC })).toBe(false);
  });

  it('não vale em iPhone nem em Android, mesmo com a tela larga', () => {
    expect(ehTravaDoComputador({ modoCelular: false, userAgent: UA_IPHONE })).toBe(false);
    expect(ehTravaDoComputador({ modoCelular: false, userAgent: UA_ANDROID })).toBe(false);
  });

  it('não vale na casca Android (trava nativa)', () => {
    expect(ehTravaDoComputador({ modoCelular: false, userAgent: UA_SHELL })).toBe(false);
  });
});
